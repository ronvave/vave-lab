// Cook Islands Admin, review page and public forms, on the Supabase database.
import postgres from "npm:postgres@3.4.5";
import { createHash, createHmac } from "node:crypto";
import { runCook } from "./store.js";
import { whoIs, isRefresh, exportAll } from "./auth.js";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, accept, authorization", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Cache-Control": "no-store" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const hashes = { sha256: (b: Uint8Array) => new Uint8Array(createHash("sha256").update(b).digest()), hmac: (b: Uint8Array, k: string) => new Uint8Array(createHmac("sha256", k).update(b).digest()) };
const PUBLIC = ["submitNewsStory", "submitScholarProfileUpdate", "submitPublicationGeography"];
