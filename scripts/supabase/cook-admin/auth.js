// Who is asking. The Admin secret and the Google accounts are the ones the old Google service
// already accepted: each is checked there once, then remembered here (the secret only as a salted hash).
import { fromBase64, toBase64, bytesOf } from "./google.js";
const OLD = "https://script.google.com/macros/s/AKfycbyHwELD4WC5PgCVb5HUouNYyPdwsGzDTmeb6wiMwV4brUQAfP_ZJPMsHUjo4yTAjEzxJQ/exec";
const GOOGLE_CLIENT = "736953802264-krjcv9i8onhoesmg5fe6vhaie9lc7o4k.apps.googleusercontent.com";
const text = (b) => new TextDecoder().decode(fromBase64(b));
const sha = async (s) => toBase64(new Uint8Array(await crypto.subtle.digest("SHA-256", bytesOf(s))));
const keys = {};

async function claimsOf(token, jwks) {
  if (typeof token !== "string" || token.length > 16000) throw 0;
  const [h, p, s, extra] = token.split("."); if (!s || extra !== undefined) throw 0;
  const head = JSON.parse(text(h)); if (head.alg !== "RS256") throw 0;
  const find = () => keys[jwks]?.list.find((k) => k.kid === head.kid && k.kty === "RSA");
  if (!find() || keys[jwks].at < Date.now() - 3600e3) { const r = await fetch(jwks, { signal: AbortSignal.timeout(8000) }); if (r.ok) keys[jwks] = { list: (await r.json()).keys, at: Date.now() }; }
  const k = find(); if (!k) throw 0;
  const key = await crypto.subtle.importKey("jwk", { kty: "RSA", n: k.n, e: k.e, alg: "RS256" }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, fromBase64(s), bytesOf(h + "." + p))) throw 0;
  const c = JSON.parse(text(p)), now = Date.now() / 1000;
  if (!(c.exp > now) || !(c.iat < now + 60) || (c.nbf && c.nbf > now + 60)) throw 0;
  return c;
}
const askOld = async (body) => { const r = await fetch(OLD, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) }); return await r.json(); };
const asService = (sql, f) => sql.begin(async (tx) => { await tx`select set_config('role','cook_service',true)`; return await f(tx); });

export async function whoIs(sql, body, old = askOld) {
  if (body.idToken) {
    let c;
    try {
      c = await claimsOf(body.idToken, "https://www.googleapis.com/oauth2/v3/certs");
      if (c.aud !== GOOGLE_CLIENT || (c.azp && c.azp !== GOOGLE_CLIENT) || !["accounts.google.com", "https://accounts.google.com"].includes(c.iss) || c.email_verified !== true || !/^\d{1,255}$/.test(c.sub)) throw 0;
      c.email = c.email.toLowerCase();
      if (!/@gmail\.com$/.test(c.email) && c.email.split("@")[1] !== String(c.hd || "").toLowerCase()) throw 0;
    } catch { return { reason: "Google identity could not be verified. Please sign in again." }; }
    const no = { reason: "This Google account is not on the current review roster. Ask the Owner to check the access settings." };
    const [known] = await asService(sql, (tx) => tx`select email, google_sub, role, active from cook_app.reviewer where email=${c.email} or google_sub=${c.sub}`);
    let role = known?.role;
    if (known) { if (!known.active || known.email !== c.email || known.google_sub !== c.sub) return no; }
    else {
      const j = await old({ action: "reviewCapabilities", idToken: body.idToken }).catch(() => ({}));
      if (j.status !== "ok" || !["owner", "admin"].includes(j.role)) return no;
      role = j.role;
      await asService(sql, (tx) => tx`insert into cook_app.reviewer(email,google_sub,role) values (${c.email},${c.sub},${role}) on conflict do nothing`);
    }
    return { role, actor: `${c.email} (${role}; Google ${c.sub})` };
  }
  const secret = String(body.secret || ""), ts = Number(body.clientTs);
  if (!secret || secret.length > 500 || !(Math.abs(Date.now() - ts) < 5 * 60e3)) return {};
  const [k] = await asService(sql, (tx) => tx`select salt, hash from cook_app.admin_key`);
  if (k) { if (await sha(k.salt + secret) !== k.hash) return {}; }
  else {
    const j = await old({ action: "ping", secret, clientTs: Date.now() }).catch(() => ({}));
    if (j.status !== "ok" || j.pong !== true) return {};
    const salt = crypto.randomUUID() + crypto.randomUUID(), hash = await sha(salt + secret);
    await asService(sql, (tx) => tx`insert into cook_app.admin_key(salt,hash) values (${salt},${hash}) on conflict do nothing`);
  }
  return { role: "owner", actor: "Ron Vave (owner)" };
}

/** Only this project's own GitHub refreshes, running from the main branch, may read the export. */
export async function isRefresh(token) {
  try {
    const c = await claimsOf(token, "https://token.actions.githubusercontent.com/.well-known/jwks");
    return c.iss === "https://token.actions.githubusercontent.com" && c.aud === "cook-admin-export" && c.repository === "ronvave/vave-lab" && c.repository_owner === "ronvave" && c.ref === "refs/heads/main"
      && ["schedule", "workflow_dispatch", "push", "workflow_run"].includes(c.event_name);
  } catch { return false; }
}
export async function exportAll(sql) {
  return await asService(sql, async (tx) => {
    const [{ e }] = await tx`select cook_app.export() e`;
    // approved event flyers go inside the locked news file; nothing is published openly
    e.files = {};
    for (const f of await tx`select f.file_id, f.mime, f.content from cook_app.file f where f.public and exists (select 1 from cook.news n where n.show_on_dashboard and (n.flyer_url like '%'||f.file_id||'%' or n.event_details like '%'||f.file_id||'%'))`) e.files[f.file_id] = { mime: f.mime, data: toBase64(f.content) };
    return e;
  });
}
