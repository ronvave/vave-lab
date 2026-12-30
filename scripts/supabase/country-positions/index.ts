// Delete a position, and bring it back, for all 16 country Admins. Owner sign-in only.
// Fiji signs in with its own database login; the others with that country's Admin password. The work is in position_desk.api (schema.sql).
import postgres from "npm:postgres@3.4.5";
import { CA } from "./ca.ts";
import { whoIs } from "./auth.js";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Cache-Control": "no-store" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const WORDS = ["fiji", "tonga", "cook", "samoa", "asm", "solomon", "vanuatu", "png", "fsm", "hawaii", "nz", "kiribati", "marshall", "naoero", "palau", "tuvalu"];
const pause = () => new Promise((r) => setTimeout(r, 800));
const no = async () => { await pause(); return reply({ status: "unauthorized", reason: "Your sign-in was not accepted. Sign in again with the Owner password." }, 401); };
const tls = { ssl: { ca: CA, rejectUnauthorized: true }, max: 1, prepare: false, connect_timeout: 10, idle_timeout: 5, onnotice: () => {} };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return reply({ status: "bad_request" }, 405);
  let body: any;
  try { const raw = await req.text(); if (raw.length > 20_000) throw 0; body = JSON.parse(raw); if (!body || typeof body !== "object") throw 0; } catch { return reply({ status: "bad_request" }, 400); }
  const word = String(body.country ?? ""), q = body.request, secret = body.secret;
  if (!WORDS.includes(word) || typeof secret !== "string" || !secret || secret.length > 500) return await no();
  if (!q || typeof q !== "object" || !["delete", "restore", "removed"].includes(q.action)) return reply({ status: "bad_request" }, 400);
  const fiji = word === "fiji";
  if (fiji && secret.length < 16) return await no();
  const sql = fiji
    ? postgres({ host: "aws-1-us-west-2.pooler.supabase.com", port: 5432, database: "postgres", username: "fiji_admin_editor.jifqtyorvvoyotqvlphh", password: secret, ...tls } as any)
    : postgres(Deno.env.get("SUPABASE_DB_URL")!, tls as any);
  try {
    let actor = "Ron Vave (owner)";
    if (!fiji) { const w: any = await whoIs(sql, word, { secret, clientTs: body.clientTs }); if (w.role !== "owner") return await no(); actor = w.actor; }
    const [{ out }] = await sql.begin(async (tx: any) => { await tx`select set_config('statement_timeout','20s',true)`; return await tx`select position_desk.api(${word}, ${tx.json(q)}, ${actor}) out`; });
    return reply(out);
  } catch (e) {
    const code = String((e as { code?: string })?.code || "");
    if (code === "28P01" || code === "28000") return await no();
    console.error("country-positions", word, code || (e as Error)?.name); // never logs the request
    return reply({ status: "error", reason: "The database could not finish this, and nothing was changed. Please try again." }, 502);
  } finally { await sql.end({ timeout: 2 }).catch(() => {}); }
});
