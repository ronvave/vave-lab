// Who is asking: the country's own Admin password (checked against its salted hash), or a Google account on that country's
// review list. The same tables as each country's own Admin, so one country's sign-in never opens another's.
const enc = new TextEncoder();
const bytesOf = (v) => typeof v === "string" ? enc.encode(v) : v instanceof Uint8Array ? v : Uint8Array.from(v, (b) => b & 255);
function toBase64(v) { const b = bytesOf(v); let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); }
function fromBase64(s) { const t = atob(String(s).replace(/^data:[^,]*,/, "").replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/")), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; }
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
const asService = (sql, word, f) => sql.begin(async (tx) => { await tx`select set_config('role',${word + "_service"},true)`; return await f(tx); });

export async function whoIs(sql, word, body) {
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
    if (!known || !known.active || known.email !== c.email || known.google_sub !== c.sub || !["owner", "admin"].includes(known.role)) return no;
    const role = known.role;
    return { role, actor: `${c.email} (${role}; Google ${c.sub})` };
  }
  const secret = String(body.secret || ""), ts = Number(body.clientTs);
  if (!secret || secret.length > 500 || !(Math.abs(Date.now() - ts) < 5 * 60e3)) return {};
  const [k] = await asService(sql, word, (tx) => tx`select salt, hash from ${tx(word + "_app.admin_key")}`);
  if (!k || await sha(k.salt + secret) !== k.hash) return {};
  return { role: "owner", actor: "Ron Vave (owner)" };
}
