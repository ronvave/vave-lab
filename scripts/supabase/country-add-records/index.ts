// "Add records" for fifteen country Admins: Tonga, Cook Islands, Samoa, American Samoa, Solomon Islands, Vanuatu, PNG, FSM, Hawaiʻi, New Zealand, Kiribati, Marshall Islands, Naoero, Palau and Tuvalu.
// Opened with each country's own Admin sign-in, Owner only. Every request runs as that country's own database login, so it cannot reach another country.
import postgres from "npm:postgres@3.4.5";
import { CA } from "./ca.ts";
import { whoIs } from "./auth.js";
import { CONFIG } from "./config.js";
import { addOptions, addRecord, context, linkAuthors } from "./add.js";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Cache-Control": "no-store" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const WORD: Record<string, string> = { TON: "tonga", COK: "cook", WSM: "samoa", ASM: "asm", SLB: "solomon", VUT: "vanuatu", PNG: "png", FSM: "fsm", HAW: "hawaii", NZL: "nz", KIR: "kiribati", MHL: "marshall", NRO: "naoero", PLW: "palau", TUV: "tuvalu" };
const pause = () => new Promise((r) => setTimeout(r, 800));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return reply({ status: "bad_request" }, 405);
  let body: any;
  try { const raw = await req.text(); if (raw.length > 200_000) throw 0; body = JSON.parse(raw); } catch { return reply({ status: "bad_request" }, 400); }
  const r = body?.request, code = String(body?.country ?? ""), word = Object.hasOwn(WORD, code) ? WORD[code] : "";
  if (!word || typeof body.secret !== "string" || !body.secret) { await pause(); return reply({ status: "unauthorized" }, 401); }
  if (!r || typeof r !== "object" || !["addOptions", "addRecord", "linkAuthors"].includes(r.action)) return reply({ status: "bad_request" }, 400);
  const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { ssl: { ca: CA, rejectUnauthorized: true }, max: 1, prepare: false, connect_timeout: 10, idle_timeout: 5, onnotice: () => {} });
  try {
    const w: any = await whoIs(sql, word, { secret: body.secret, clientTs: body.clientTs });
    if (w.role !== "owner") { await pause(); return reply({ status: "unauthorized", reason: "Please sign in again." }, 401); }
    const writes = r.action === "linkAuthors" || (r.action === "addRecord" && r.dryRun === false);
    return reply(await sql.begin(async (tx: any) => {
      await tx`select set_config('role', ${word + "_service"}, true), set_config(${word + "_app.actor"}, ${w.actor}, true)`;
      if (writes) await tx`select pg_advisory_xact_lock(${(CONFIG as any)[word].lock})`;
      const c = await context(tx, word, w.actor);
      return await (r.action === "addOptions" ? addOptions(c) : r.action === "addRecord" ? addRecord(c, r) : linkAuthors(c, r));
    }));
  } catch (e) {
    console.error("country-add-records", word, (e as { code?: string })?.code || (e as Error)?.name, String((e as Error)?.message || "").slice(0, 200));
    return reply({ status: "error", reason: "The database could not finish this, and nothing was saved. Please try again." }, 502);
  } finally { await sql.end({ timeout: 2 }).catch(() => {}); }
});
