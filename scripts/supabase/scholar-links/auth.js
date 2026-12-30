// Who is asking. The Admin secret and the Google accounts are the ones the old Google service
// already accepted: each is checked there once, then remembered here (the secret only as a salted hash).
// Every country has its own secret, roster and database login, so one country's sign-in never opens another's.
import { fromBase64, toBase64, bytesOf } from "./google.js";
const OLD = {
  "tonga": "https://script.google.com/macros/s/AKfycbwm6ZOEFya_NOPmMswjxjpqLsoXaYuoH5tMvc2hP29YakWf7dV9728y0iEHmx3WsKGSow/exec",
  "cook": "https://script.google.com/macros/s/AKfycbyHwELD4WC5PgCVb5HUouNYyPdwsGzDTmeb6wiMwV4brUQAfP_ZJPMsHUjo4yTAjEzxJQ/exec",
  "samoa": "https://script.google.com/macros/s/AKfycbxqfcXlNQRmBQxzfOELop6hRmPls09QUw5ASEl-pv7u7xde_CdP1agJaHJkDltGcYjajw/exec",
  "asm": "https://script.google.com/macros/s/AKfycbw9fCUOLoh-E6vVy-Ib8hxzbT7xgBbmqMN2skozZr85li__OjrYCqUEa6kFG9GRguc04g/exec",
  "solomon": "https://script.google.com/macros/s/AKfycbw4iymIpI7y7ctyn3Iaufk--QIdwBlFToWwOG1CuI_EsD9YOMkNtCe7N_n_OEWhi7PyAg/exec",
  "vanuatu": "https://script.google.com/macros/s/AKfycbwVPbJqKkMh6GXjftGz6OhPn0fHR-KxIYPWhAAwThmC0Nt2gJP7y5HsNOGiweSIqaYv/exec",
  "png": "https://script.google.com/macros/s/AKfycbzCmtvIDxUt6EwgX_QQ-4xVkxg3T1nMSiHgCt7gJ3cvWY3RRYb7Wf-H3mD1GXAoelCfuQ/exec",
  "fsm": "https://script.google.com/macros/s/AKfycbzWuFGHXSowmL9ssHrAFG0HcOgPisRbd0Tx76RZauLu-pllVu2gEIcarHkWcQNgMxQ/exec",
  "hawaii": "https://script.google.com/macros/s/AKfycbwLGQbpNunFLEHzN1vs2YdA64Q7IJyXwJ8Qo07XwI3PkVQY2yVlydESe_Gr8j1TwtXOsA/exec",
  "nz": "https://script.google.com/macros/s/AKfycbw_3d6l0G0eU2z3jqJjXCofHNLDFzy4xRMwbxHMpJ7vjP86fqlwohH3zgjyUaWcU558/exec"
};
// Built on Supabase from the start: no old service to ask, so only the saved password hash and roster count.
const SUPABASE_ONLY = ["kiribati", "marshall", "naoero", "palau", "tuvalu"];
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
const askOld = async (word, body) => { const r = await fetch(OLD[word], { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) }); return await r.json(); };
const asService = (sql, word, f) => sql.begin(async (tx) => { await tx`select set_config('role',${word + "_service"},true)`; return await f(tx); });

export async function whoIs(sql, word, body, old = askOld) {
  if (!Object.hasOwn(OLD, word) && !SUPABASE_ONLY.includes(word)) return {};
  if (body.idToken) {
    let c;
    try {
      c = await claimsOf(body.idToken, "https://www.googleapis.com/oauth2/v3/certs");
      if (c.aud !== GOOGLE_CLIENT || (c.azp && c.azp !== GOOGLE_CLIENT) || !["accounts.google.com", "https://accounts.google.com"].includes(c.iss) || c.email_verified !== true || !/^\d{1,255}$/.test(c.sub)) throw 0;
      c.email = c.email.toLowerCase();
      if (!/@gmail\.com$/.test(c.email) && c.email.split("@")[1] !== String(c.hd || "").toLowerCase()) throw 0;
    } catch { return { reason: "Google identity could not be verified. Please sign in again." }; }
    const no = { reason: "This Google account is not on the current review roster. Ask the Owner to check the access settings." };
    const [known] = await asService(sql, word, (tx) => tx`select email, google_sub, role, active from ${tx(word + "_app.reviewer")} where email=${c.email} or google_sub=${c.sub}`);
    let role = known?.role;
    if (known) { if (!known.active || known.email !== c.email || known.google_sub !== c.sub) return no; }
    else if (!Object.hasOwn(OLD, word)) return no;
    else {
      const j = await old(word, { action: "reviewCapabilities", idToken: body.idToken }).catch(() => ({}));
      if (j.status !== "ok" || !["owner", "admin"].includes(j.role)) return no;
      role = j.role;
      await asService(sql, word, (tx) => tx`insert into ${tx(word + "_app.reviewer")} (email,google_sub,role) values (${c.email},${c.sub},${role}) on conflict do nothing`);
    }
    return { role, actor: `${c.email} (${role}; Google ${c.sub})` };
  }
  const secret = String(body.secret || ""), ts = Number(body.clientTs);
  if (!secret || secret.length > 500 || !(Math.abs(Date.now() - ts) < 5 * 60e3)) return {};
  const [k] = await asService(sql, word, (tx) => tx`select salt, hash from ${tx(word + "_app.admin_key")}`);
  if (k) { if (await sha(k.salt + secret) !== k.hash) return {}; }
  else if (!Object.hasOwn(OLD, word)) return {};
  else {
    const j = await old(word, { ...(word === "vanuatu" ? { method: "getVanuatuAdminState" } : { action: "ping" }), secret, clientTs: Date.now() }).catch(() => ({}));
    if (word === "vanuatu" ? !(j.ok === true && j.result?.country === "Vanuatu") : (j.status !== "ok" || j.pong !== true)) return {};
    const salt = crypto.randomUUID() + crypto.randomUUID(), hash = await sha(salt + secret);
    await asService(sql, word, (tx) => tx`insert into ${tx(word + "_app.admin_key")} (salt,hash) values (${salt},${hash}) on conflict do nothing`);
  }
  return { role: "owner", actor: "Ron Vave (owner)" };
}
