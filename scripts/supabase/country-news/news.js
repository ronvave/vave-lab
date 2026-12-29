// One news story typed in by a signed-in Admin or collaborator. Shared by all 16 countries.
// The caller has already proved who is asking and opened a transaction as that country's own database login.
const P = { asm: "ASM", cook: "COK", fsm: "FSM", hawaii: "HAW", kiribati: "KIR", marshall: "MHL", naoero: "NRO", nz: "NZ", palau: "PLW", png: "PNG", samoa: "WSM", solomon: "SOL", tonga: "TNG", tuvalu: "TUV", vanuatu: "VAN", fiji: "ITK" };
export const CODES = P;
const LOCK = { cook: 20261223, tonga: 20261231, samoa: 20261232, asm: 20261233, solomon: 20261234, vanuatu: 20261235, fsm: 20261236, hawaii: 20261237, png: 20261238, nz: 20261239, naoero: 20261240, tuvalu: 20261241, kiribati: 20261242, marshall: 20261243, palau: 20261244 };
export const lockOf = (w) => LOCK[w];
const TYPES = ["News", "Thesis", "Publication", "Event"], OPEN = ["Thesis", "Publication"];
const CATEGORIES = ["Award", "Appointment", "Graduation", "Milestone", "Publication", "Research", "News"];
const TRACK = /^(fbclid|gclid|dclid|msclkid|igshid|mc_cid|mc_eid|yclid|_ga|mibextid|utm_[a-z_]+)$/i;
const cut = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, n);
const bad = (reason) => ({ status: "bad_request", reason });

export function cleanUrl(v) {
  const s = cut(v, 2000); if (!s || s.length > 700) return "";
  let u; try { u = new URL(s); } catch { return ""; }
  if (!/^https?:$/.test(u.protocol) || !u.hostname.includes(".") || u.username || u.password || /\s/.test(s)) return "";
  const m = /^([^?#]*)(\?[^#]*)?(#.*)?$/.exec(s), keep = (m[2] || "").slice(1).split("&").filter((x) => x && !TRACK.test(x.split("=")[0]));
  return m[1] + (keep.length ? "?" + keep.join("&") : "") + (m[3] || "");
}
/** The same page, whatever the http/https, www, tracking or trailing slash. The rest of the address counts. */
export const linkKey = (v) => cleanUrl(v).replace(/#.*$/, "").replace(/^https?:\/\/(www\.)?/i, "").replace(/^[^/?]+/, (h) => h.toLowerCase()).replace(/\/+(?=$|\?)/, "");
const printed = (s) => s.g?.trim() && s.f?.trim() && /,/.test(s.n || "") ? s.g.trim() + " " + s.f.trim() : cut(s.n, 200) || [s.g, s.f].filter(Boolean).join(" ").trim();

export async function roster(sql, w) {
  const t = w === "fiji" ? "fiji_admin" : w;
  const rows = await sql`select scholar_id id, scholar_name n, given_names g, family_name f, name_variants_aliases a, preferred_family_name p, current_institution i from ${sql(t + ".scholar")} order by scholar_name`;
  return { status: "ok", roster: rows.map((s) => ({ id: s.id, name: printed(s), aliases: [s.n, s.g, s.f, s.p, s.a].filter(Boolean).join(" "), inst: s.i || "" })) };
}

export async function addNews(sql, w, actor, body) {
  const f = body.story || {}, t = w === "fiji" ? "fiji_admin" : w, news = sql(t + ".news");
  const type = TYPES.includes(f.type) ? f.type : "", open = OPEN.includes(type), shown = open ? cut(f.displayName, 160) : "";
  if (!type) return bad("Choose the type.");
  const url = cleanUrl(f.articleUrl), head = cut(f.headline, 300), date = cut(f.date, 20), rawImg = cut(f.imageUrl, 2000), img = rawImg ? cleanUrl(rawImg) : "";
  const cat = type === "News" && CATEGORIES.includes(f.category) ? f.category : "";
  if (!url) return bad("The link is not a valid web address.");
  if (!head) return bad("Headline is required.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) return bad("Enter a real date.");
  if (type === "News" && !cat) return bad("Choose a category.");
  if (rawImg && !img) return bad("The picture link is not a valid web address.");
  const ids = [...new Set((Array.isArray(f.scholarIds) ? f.scholarIds : []).slice(0, 40).map((x) => cut(x, 30).toUpperCase()).filter(Boolean))];
  if (!ids.length && !(open && shown)) return bad(open ? "Choose a scholar, or enter the author name(s)." : "Choose at least one scholar.");
  const found = ids.length ? await sql`select scholar_id id, scholar_name n, given_names g, family_name f from ${sql(t + ".scholar")} where scholar_id in ${sql(ids)}` : [];
  const picked = ids.map((x) => found.find((s) => s.id === x)), missing = ids.filter((_, i) => !picked[i]);
  if (missing.length) return bad("Not in the database: " + missing.join(", ") + ".");

  if (body.allowDuplicate !== true) {
    const k = linkKey(url), same = (r) => linkKey(r.u) === k;
    const known = (await sql`select article_url u, headline, scholar_display_name who, show_on_dashboard shown from ${news} where article_url<>''`).filter(same);
    const waiting = (await sql`select article_url u from ${sql((w === "fiji" ? "fiji_admin" : w + "_intake") + ".news_submission")} where article_url<>'' and status='Pending'`).filter(same);
    if (known.length || waiting.length) return { status: "duplicate", saved: false, existing: known.map((r) => ({ headline: r.headline || "", scholars: r.who || "", shown: r.shown === true })), waiting: waiting.length };
  }
  const names = picked.map(printed), who = shown || (names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names.at(-1) : names[0]);
  const stem = w === "hawaii" ? "HAW-N" : P[w] + "-NEWS";
  const [{ id }] = await sql`select ${stem}::text||lpad((coalesce(max(substring(news_id from ${"^" + stem + "([0-9]+)$"}::text)::int),0)+1)::text,4,'0') id from ${news}`;
  await sql`insert into ${news} ${sql({
    news_id: id, scholar_id: ids.join("; ") || null, scholar_display_name: who, category: cat || null, headline: head, outlet: cut(f.outlet, 160) || null, publication_date: date, article_url: url, image_url: img || null,
    image_credit: img ? cut(f.imageCredit, 200) || null : null, summary: cut(f.summary, 600) || null, show_on_dashboard: true, added_by: actor.split(" (")[0], added_on: (await sql`select (now() at time zone 'Pacific/Honolulu')::date::text d`)[0].d,
    notes: "Added in Admin", announcement_type: type, event_time: type === "Event" ? cut(f.eventTime, 120) || null : null, event_location: type === "Event" ? cut(f.eventLocation, 200) || null : null })}`;
  // Every country but Fiji links the story to its scholars' cards with a database trigger.
  if (w === "fiji") for (let i = 0; i < ids.length; i++) await sql`insert into fiji_admin.news_scholar(news_id,scholar_id,position) values (${id},${ids[i]},${i + 1})`;
  const linked = Number((await sql`select count(*) n from ${sql(t + ".news_scholar")} where news_id=${id}`)[0].n);
  if (linked !== ids.length) throw new Error("the story was not linked to every scholar");
  if (w !== "fiji") await log(sql, w, actor, ids.join("; ") || "(not in database)", id + " · " + type + " · " + head);
  return { status: "ok", saved: true, newsId: id, linked, scholars: who };
}

// Each country's Master change log keeps the columns it had in its worksheet. Fiji's is written by the database.
async function log(sql, w, actor, sid, text) {
  const T = sql(w + "_audit.change_log"), utc = new Date().toISOString(), [{ d }] = await sql`select (now() at time zone 'Pacific/Honolulu')::date::text d`;
  if (["asm", "hawaii", "naoero", "nz", "png", "tonga"].includes(w)) return await sql`insert into ${T} ${sql({ version: "admin-news", date: d, change: "News story added in Admin: " + text, scope_impact: sid, source: actor })}`;
  if (w === "solomon") return await sql`insert into ${T} ${sql({ timestamp: d, editor: actor, sheet: "News", record_id: sid, field: "News ID", new_value: text, reason: "Admin news story", source: actor })}`;
  const long = !["cook", "tuvalu", "samoa"].includes(w), stem = P[w] + (long ? "-CHG-" : "-CHG");
  const cid = w === "vanuatu" ? stem + crypto.randomUUID() : (await sql`select ${stem}::text||lpad((coalesce(max(substring(change_id from ${"^" + stem + "([0-9]+)$"}::text)::int),0)+1)::text,${long ? 6 : 4}::int,'0') id from ${T}`)[0].id;
  if (w === "samoa") return await sql`insert into ${T} ${sql({ change_id: cid, timestamp_utc: utc.slice(0, 19) + "Z", editor: actor, sheet: "News", row_key_stable_id: sid, field: "News ID", new_value: text, reason: "Admin news story" })}`;
  await sql`insert into ${T} ${sql({ change_id: cid, changed_at_utc: utc.slice(0, 16).replace("T", " ") + " UTC", changed_by: actor, entity_type: "News", entity_id: sid, field_action: "News ID", new_value: text, source_reason: "Admin news story", deployment_version: "country-news", sheet: "News" })}`;
}
