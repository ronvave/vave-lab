// Publish now for Fiji Admin. It needs the Fiji Admin password and Ron's private publish code, checked here on every request.
// Two secrets, set by Ron in Supabase: FIJI_PUBLISH_CODE and FIJI_PUBLISH_GITHUB_KEY (Actions on ronvave/vave-lab only).
// The browser keeps a pass made from the code, never the code. Changing the code switches every browser off.
import postgres from "npm:postgres@3.4.5";
import { CA } from "./ca.ts";
import { readRuns, settle } from "./state.js";
const CORS = { "Access-Control-Allow-Origin": "https://ronvave.github.io", "Vary": "Origin", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Cache-Control": "no-store" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const pause = () => new Promise((r) => setTimeout(r, 1000));
const REPO = "https://api.github.com/repos/ronvave/vave-lab/actions/workflows/";
const bytes = (s: string) => new TextEncoder().encode(s);
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function passFor(code: string) {
  const key = await crypto.subtle.importKey("raw", bytes(code), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, bytes("fiji-publish-pass-v1")));
}
function same(a: string, b: string) { let d = a.length ^ b.length; for (let i = 0; i < b.length; i++) d |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i); return d === 0; }
class GitHubError extends Error { constructor(public code: number) { super("github " + code); } }
async function github(path: string, init: RequestInit = {}) {
  const res = await fetch(REPO + path, { ...init, signal: AbortSignal.timeout(15000), headers: { "Authorization": "Bearer " + (Deno.env.get("FIJI_PUBLISH_GITHUB_KEY") ?? "").trim(), "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "fiji-publish" } });
  if (!res.ok) { await res.body?.cancel(); throw new GitHubError(res.status); }
  return res.status === 204 ? null : await res.json();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return reply({ status: "bad_request" }, 405);
  let b: Record<string, unknown>;
  try { const text = await req.text(); if (text.length > 4000) throw 0; b = JSON.parse(text); if (!b || typeof b !== "object") throw 0; } catch { return reply({ status: "bad_request" }, 400); }
  const pw = b.password;
  if (typeof pw !== "string" || pw.length < 16 || pw.length > 200) { await pause(); return reply({ status: "unauthorized" }, 401); }
  if (!["unlock", "status", "publish"].includes(String(b.action))) return reply({ status: "bad_request" }, 400);
  const sql = postgres({
    host: "aws-1-us-west-2.pooler.supabase.com", port: 5432, database: "postgres", username: "fiji_admin_editor.jifqtyorvvoyotqvlphh", password: pw,
    ssl: { ca: CA, rejectUnauthorized: true }, max: 1, prepare: false, connect_timeout: 10, idle_timeout: 5, onnotice: () => {},
  });
  try {
    await sql`select 1`; // the Fiji Admin password is right
    const code = (Deno.env.get("FIJI_PUBLISH_CODE") ?? "").trim();
    if (code.length < 12) return reply({ status: "not_set_up", reason: code ? "The publish code saved in Supabase is too short. It needs at least 12 characters." : "The publish code has not been saved in Supabase yet." });
    const pass = await passFor(code);
    if (b.action === "unlock") {
      if (typeof b.code !== "string" || !same(await passFor(b.code.trim() || "-"), pass)) { await pause(); return reply({ status: "wrong_code" }, 403); }
      return reply({ status: "ok", pass });
    }
    if (typeof b.pass !== "string" || !same(b.pass, pass)) { await pause(); return reply({ status: "wrong_code" }, 403); }
    if (!(Deno.env.get("FIJI_PUBLISH_GITHUB_KEY") ?? "").trim()) return reply({ status: "not_set_up", reason: "The GitHub key has not been saved in Supabase yet." });

    const [runs, deploys] = await Promise.all([github("refresh-master-file.yml/runs?branch=main&per_page=20"), github("deploy-pages-validated.yml/runs?branch=main&per_page=50")]);
    const r = readRuns(runs.workflow_runs, deploys.workflow_runs, Date.now());
    // One added record counts once; one edited field counts once however many times it was edited.
    const [{ n }] = await sql`select count(distinct (worksheet, record_id, case when operation = 'UPDATE' then field else operation end))::int as n
      from fiji_admin.change_log where changed_at > ${r.since ?? "1970-01-01"}::text::timestamptz and field not like '%(follows)'
      and worksheet in ('Scholars','Graduate Degrees','Positions','Publications','Authorship','Publication provinces','Web profile','News','Research locations')`;
    const state = settle(r.phase, n);
    let started = false;
    if (b.action === "publish" && state !== "publishing" && state !== "published") {
      await github("refresh-master-file.yml/dispatches", { method: "POST", body: JSON.stringify({ ref: "main", inputs: { then_regional: "true" } }) });
      started = true;
    }
    return reply({ status: "ok", state: started ? "publishing" : state, started, count: n, startedAt: started ? new Date().toISOString() : r.startedAt, publishedAt: r.publishedAt });
  } catch (e) {
    if (e instanceof GitHubError) {
      console.error("fiji-publish github", e.code);
      return reply({ status: "error", reason: e.code === 401 ? "GitHub did not accept the key. It may have expired." : e.code === 403 || e.code === 404 ? "The GitHub key cannot start updates. It needs Actions: Read and write for vave-lab." : "GitHub did not respond properly." }, 502);
    }
    const c = String((e as { code?: string })?.code ?? "");
    if (c === "28P01" || c === "28000") { await pause(); return reply({ status: "unauthorized" }, 401); }
    console.error("fiji-publish", c || (e as Error)?.name); // never logs the request
    return reply({ status: "error", reason: "The publishing service could not be reached." }, 502);
  } finally { await sql.end({ timeout: 2 }).catch(() => {}); }
});
