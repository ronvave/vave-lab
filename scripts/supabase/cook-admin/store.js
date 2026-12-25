// Runs the review code against the database: load what it asks for, run it, save its changes together.
import { makeGoogle, bytesOf } from "./google.js";
import { makeCook } from "./cook.js";
const QUEUES = ["Scholars", "Scholar Profile Submissions", "Publication Geography Submissions", "News Submissions", "Scholar Submission Blocklist"];
const READS = /^(read|preview|review(QueueCounts|Capabilities)$|ping$|describe$|submissionCapabilities$)/;
const KEPT = ["ok", "partial", "needs_confirmation", "already_resolved"]; // anything else saves nothing

async function readPage(url, headers) {
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol) || /^(localhost|\[|\d+(\.\d+){3}$)|\.(internal|local|localhost)$/i.test(u.hostname) || !u.hostname.includes(".")) return null;
    const r = await fetch(url, { headers, signal: AbortSignal.timeout(12000) });
    return { code: r.status, text: (await r.text()).slice(0, 2_000_000) };
  } catch { return null; }
}

/** who: {role, actor} already proven by index.ts, or null for the public forms. */
export async function runCook(sql, hashes, request, who) {
  const action = request.action || "write", read = READS.test(action) || (action === "write" && request.dryRun === true);
  const pages = {};
  return await sql.begin(async (tx) => {
    await tx`select set_config('role','cook_service',true), set_config('statement_timeout','20s',true)`;
    if (!read) await tx`select pg_advisory_xact_lock(20261223)`;
    const data = { tabs: {}, files: {}, pages, settings: {} };
    for (const r of await tx`select key, value from cook_app.setting`) data.settings[r.key] = r.value;
    data.settings.SHARED_SECRET = data.settings.SIGNING_KEY; // signs review plans only; never a login
    const load = async (names) => Object.assign(data.tabs, (await tx`select cook_app.workbook(${names}::text[]) w`)[0].w);
    await load(QUEUES);
    for (let round = 0; round < 40; round++) {
      const g = makeGoogle(data, hashes);
      const cook = makeCook(g.services, who);
      const res = request.get ? cook.doGet({ parameter: { action } }) : cook.doPost({ postData: { contents: JSON.stringify(request) } });
      const n = g.out.need;
      if (n.tabs.size || n.files.size || n.pages.size) {
        if (n.tabs.size) await load([...n.tabs]);
        for (const id of n.files) { const [f] = await tx`select name, mime, content, public from cook_app.file where file_id=${id}`; data.files[id] = f || null; }
        for (const [u, h] of n.pages) pages[u] = await readPage(u, h);
        continue;
      }
      const body = JSON.parse(res.text);
      if (!read && KEPT.includes(body.status)) await save(tx, g.out, cook.actor());
      return body;
    }
    throw new Error("too many rounds");
  });
}

async function save(tx, out, actor) {
  await tx`select set_config('cook_app.actor', ${actor || "public form"}, true)`;
  const PIECE = 1_500_000; // one large value is more than the function can send at once
  for (const [id, f] of out.files) {
    const b = bytesOf(f.content);
    await tx`insert into cook_app.file(file_id,name,mime,size,content,public) values (${id},${f.name},${f.mime},${b.length},${b.subarray(0, PIECE)},${!!f.public})
      on conflict (file_id) do update set content=excluded.content, size=excluded.size, public=excluded.public`;
    for (let i = PIECE; i < b.length; i += PIECE) await tx`update cook_app.file set content=content||${b.subarray(i, i + PIECE)} where file_id=${id}`;
  }
  for (const [k, v] of Object.entries(out.settings)) await tx`insert into cook_app.setting(key,value) values (${k},${v}) on conflict (key) do update set value=excluded.value, updated_at=now()`;
  for (const [tab, rows] of out.cells) for (const [r, cells] of [...rows].sort((a, b) => a[0] - b[0])) await tx`select cook_app.save_row(${tab}, ${r}, ${tx.json(cells)})`;
}
