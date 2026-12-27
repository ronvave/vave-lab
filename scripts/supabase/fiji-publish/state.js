// Works out what Ron's Publish now button should say, from GitHub's run lists. No network or database access here.
const t = (s) => Date.parse(s);
const LIVE = 10 * 60e3;
export const isTrial = (r) => /^Trial run/.test(r.display_title || "");
// runs: Fiji refreshes; deploys: site deployments. Both newest first.
export function readRuns(runs, deploys, now) {
  runs = runs.filter((r) => !isTrial(r));
  const done = runs.filter((r) => r.status === "completed"), active = runs.find((r) => r.status !== "completed");
  const after = (r) => deploys.filter((d) => t(d.created_at) >= t(r.updated_at) - 15e3);
  let since = null, publishedAt = null;
  for (const r of done) {
    if (r.conclusion !== "success") continue;
    const ok = after(r).filter((d) => d.status === "completed" && d.conclusion === "success").pop(); // the earliest one
    if (ok) { since = r.run_started_at; publishedAt = ok.updated_at; break; }
  }
  let phase = "idle", startedAt = null;
  const last = done[0];
  if (active) { phase = "publishing"; startedAt = active.run_started_at || active.created_at; }
  else if (last && last.run_started_at !== since) {
    if (last.conclusion !== "success") phase = "failed";
    else {
      const d = after(last), waiting = d.some((x) => x.status !== "completed");
      phase = waiting || (!d.length && now - t(last.updated_at) < LIVE) ? "publishing" : "failed";
      if (phase === "publishing") startedAt = last.run_started_at;
    }
  }
  return { phase, startedAt, since, publishedAt };
}
// Final wording state, once the number of unpublished changes is known.
export const settle = (phase, count) => phase === "publishing" ? "publishing" : count === 0 ? "published" : phase === "failed" ? "failed" : "waiting";
