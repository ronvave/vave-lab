// Pacific connections, Delete scholar, Recently deleted and Move for all 16 country Admins.
// Fiji signs in with its own database login, which is only checked here. The others are opened with each country's own Admin sign-in, Owner only. All the work is in scholar_links.api (schema.sql).
import postgres from "npm:postgres@3.4.5";
import { CA } from "./ca.ts";
import { whoIs } from "./auth.js";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Cache-Control": "no-store" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const WORD: Record<string, string> = { FJI: "fiji", TON: "tonga", COK: "cook", WSM: "samoa", ASM: "asm", SLB: "solomon", VUT: "vanuatu", PNG: "png", FSM: "fsm", HAW: "hawaii", NZL: "nz", KIR: "kiribati", MHL: "marshall", NRO: "naoero", PLW: "palau", TUV: "tuvalu" };
const pause = () => new Promise((r) => setTimeout(r, 800));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return reply({ status: "bad_request" }, 405);
  let body: any;
  try { const raw = await req.text(); if (raw.length > 200_000) throw 0; body = JSON.parse(raw); } catch { return reply({ status: "bad_request" }, 400); }
  const r = body?.request, code = String(body?.country ?? ""), word = Object.hasOwn(WORD, code) ? WORD[code] : "";
  if (!word || typeof body.secret !== "string" || !body.secret) { await pause(); return reply({ status: "unauthorized" }, 401); }
  if (!r || typeof r !== "object" || !["read", "save", "delete", "removed", "restore", "move", "ethnicity", "save_ethnicity"].includes(r.action)) return reply({ status: "bad_request" }, 400);
  const tls: any = { ssl: { ca: CA, rejectUnauthorized: true }, max: 1, prepare: false, connect_timeout: 10, idle_timeout: 5, onnotice: () => {} };
  if (word === "fiji") {
    if (body.secret.length < 16 || body.secret.length > 500) { await pause(); return reply({ status: "unauthorized" }, 401); }
    const door = postgres({ host: "aws-1-us-west-2.pooler.supabase.com", port: 5432, database: "postgres", username: "fiji_admin_editor.jifqtyorvvoyotqvlphh", password: body.secret, ...tls });
    try { await door`select 1`; } catch (e) {
      const c = String((e as { code?: string })?.code || "");
      if (c === "28P01" || c === "28000") { await pause(); return reply({ status: "unauthorized" }, 401); }
      console.error("scholar-links sign-in", word, c || (e as Error)?.name); return reply({ status: "error", reason: "The database could not be reached, and nothing was saved. Please try again." }, 502);
    } finally { await door.end({ timeout: 2 }).catch(() => {}); }
  }
  const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, tls);
  try {
    const w: any = word === "fiji" ? { role: "owner", actor: "Ron Vave (owner)" } : await whoIs(sql, word, { secret: body.secret, clientTs: body.clientTs });
    if (w.role !== "owner") { await pause(); return reply({ status: "unauthorized", reason: "Please sign in again." }, 401); }
    if (JSON.stringify(r).length > 20_000) return reply({ status: "bad_request" }, 400);
    const [{ out }] = r.action.endsWith("ethnicity") ? await sql`select scholar_links.ethnicity(${code}, ${sql.json(r)}, ${w.actor}) out` : await sql`select scholar_links.api(${code}, ${sql.json(r)}, ${w.actor}) out`;
    return reply(out);
  } catch (e) {
    console.error("scholar-links", word, (e as { code?: string })?.code || (e as Error)?.name, String((e as Error)?.message || "").slice(0, 200));
    return reply({ status: "error", reason: "The database could not finish this, and nothing was saved. Please try again." }, 502);
  } finally { await sql.end({ timeout: 2 }).catch(() => {}); }
});
