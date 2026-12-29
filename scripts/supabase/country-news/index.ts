// "Add a news story" for the country Admins and collaborator review pages. Fiji uses the same news.js inside fiji-admin.
// Owner or a collaborator on that country's review list. Every request runs as that country's own database login.
import postgres from "npm:postgres@3.4.5";
import { CA } from "./ca.ts";
import { whoIs } from "./auth.js";
import { addNews, lockOf, roster } from "./news.js";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Cache-Control": "no-store" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const pause = () => new Promise((r) => setTimeout(r, 800));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return reply({ status: "bad_request" }, 405);
  let body: any;
  try { const raw = await req.text(); if (raw.length > 60_000) throw 0; body = JSON.parse(raw); if (!body || typeof body !== "object") throw 0; } catch { return reply({ status: "bad_request" }, 400); }
  const word = String(body.country ?? ""), r = body.request;
  if (!lockOf(word) || (!body.secret && !body.idToken)) { await pause(); return reply({ status: "unauthorized" }, 401); }
  if (!r || !["newsRoster", "addNews"].includes(r.action)) return reply({ status: "bad_request" }, 400);
  const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { ssl: { ca: CA, rejectUnauthorized: true }, max: 1, prepare: false, connect_timeout: 10, idle_timeout: 5, onnotice: () => {} });
  try {
    const w: any = await whoIs(sql, word, { secret: body.secret, idToken: body.idToken, clientTs: body.clientTs });
    if (!w.role) { await pause(); return reply({ status: "unauthorized", reason: w.reason || "Please sign in again." }, 401); }
    return reply(await sql.begin(async (tx: any) => {
      await tx`select set_config('role', ${word + "_service"}, true), set_config(${word + "_app.actor"}, ${w.actor}, true), set_config('statement_timeout','20s',true)`;
      if (r.action === "newsRoster") return await roster(tx, word);
      await tx`select pg_advisory_xact_lock(${lockOf(word)})`;
      return await addNews(tx, word, w.actor, r);
    }));
  } catch (e) {
    console.error("country-news", word, (e as { code?: string })?.code || (e as Error)?.name, String((e as Error)?.message || "").slice(0, 200));
    return reply({ status: "error", reason: "The database could not finish this, and nothing was saved. Please try again." }, 502);
  } finally { await sql.end({ timeout: 2 }).catch(() => {}); }
});
