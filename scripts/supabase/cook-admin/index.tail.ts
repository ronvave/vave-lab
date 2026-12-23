Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  let body: Record<string, any>;
  if (req.method === "GET") {
    if (new URL(req.url).searchParams.get("action") !== "submissionCapabilities") return reply({ status: "unauthorized" });
    body = { action: "submissionCapabilities", get: true };
  } else if (req.method === "POST") {
    const text = await req.text();
    if (text.length > 28_000_000) return reply({ status: "bad_request", reason: "The files are larger than 20 MB together, which is the limit. Please send fewer or smaller files." });
    try { body = JSON.parse(text); if (!body || typeof body !== "object" || Array.isArray(body)) throw 0; } catch { return reply({ status: "bad_request", reason: "invalid-json" }); }
    delete body.get;
  } else return reply({ status: "bad_request" }, 405);
  const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { ssl: { ca: CA, rejectUnauthorized: true }, max: 1, prepare: false, connect_timeout: 10, idle_timeout: 5, onnotice: () => {} });
  try {
    if (body.action === "export") {
      if (!await isRefresh((req.headers.get("authorization") || "").replace(/^Bearer /, ""))) return reply({ status: "unauthorized" }, 401);
      return reply({ status: "ok", ...await exportAll(sql) });
    }
    let who = null;
    if (!body.get && !PUBLIC.includes(body.action)) {
      const w = await whoIs(sql, body);
      if (!w.role) return reply({ status: "unauthorized", reason: w.reason || "Sign in with an authorized account." });
      who = w;
    }
    delete body.secret; delete body.idToken;
    return reply(await runCook(sql, hashes, body, who));
  } catch (e) {
    const code = String((e as { code?: string })?.code ?? "");
    console.error("cook-admin", String(body.action).slice(0, 40), code || (e as Error)?.name, code ? String((e as { constraint_name?: string }).constraint_name ?? "") : ""); // never the request itself
    const why = /^(22|23)/.test(code) ? "One of the values does not fit its field, for example text where a year or date belongs." : "Please try again in a minute.";
    return reply({ status: "error", error: "Nothing was saved. " + why, reason: "Nothing was saved. " + why });
  } finally { await sql.end({ timeout: 2 }).catch(() => {}); }
});
