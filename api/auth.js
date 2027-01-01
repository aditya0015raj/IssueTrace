import orgs from "../lib/organizations.json" with { type: "json" };
import { repository } from "../lib/public.js";
const client_id = process.env.GITHUB_CLIENT_ID || "Ov23liDBiMUijpDYJViE";
const cookie = (name, value, seconds) =>
  "__Host-" +
  name +
  "=" +
  value +
  "; HttpOnly; SameSite=Strict; Secure; Path=/; Max-Age=" +
  seconds;
async function oauth(path, data) {
  const result = await fetch("https://github.com/login/" + path, {
    method: "POST",
    headers: { Accept: "application/json" },
    body: new URLSearchParams({ client_id, ...data }),
    redirect: "error",
    signal: AbortSignal.timeout(13000),
  });
  return result.json();
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const fail = (n, error) => res.status(n).json({ error });
  if (
    req.method !== "POST" ||
    req.headers["x-issuetrace"] !== "1" ||
    !req.headers.origin ||
    ![
      "https://issue-trace.vercel.app",
      ...(process.env.VERCEL_URL ? ["https://" + process.env.VERCEL_URL] : []),
      ...(process.env.VERCEL
        ? []
        : ["http://localhost:5173", "http://127.0.0.1:5173"]),
    ].includes(req.headers.origin)
  )
    return fail(403, "Open IssueTrace on its own domain.");
  const { action } = req.body || {};
  const cookies = Object.fromEntries(
    (req.headers.cookie || "").split(/; */).map((c) => c.split("=")),
  );
  const clear = cookie("device", "", 0);
  let token = cookies["__Host-session"];
  try {
    if (action === "logout") {
      res.setHeader("Set-Cookie", [clear, cookie("session", "", 0)]);
      return res.json({ user: null });
    }
    if (action === "start") {
      const d = await oauth("device/code", {});
      if (!d.device_code || !d.user_code)
        return fail(
          429,
          "GitHub could not start login. Try again in a minute.",
        );
      res.setHeader(
        "Set-Cookie",
        cookie("device", d.device_code, d.expires_in),
      );
      return res.json({
        code: d.user_code,
        interval: d.interval || 5,
        expires: d.expires_in,
      });
    }
    if (action === "poll") {
      if (!cookies["__Host-device"])
        return fail(401, "Login expired. Sign in again.");
      const result = await oauth("oauth/access_token", {
        device_code: cookies["__Host-device"],
        grant_type: "urn:ietf:params:oauth:grant-type:device_code",
      });
      if (["authorization_pending", "slow_down"].includes(result.error))
        return res.json({ waiting: true, slow: result.error === "slow_down" });
      if (!result.access_token || result.scope)
        return fail(401, "Login expired or was declined. Sign in again.");
      token = result.access_token;
      res.setHeader("Set-Cookie", [
        clear,
        cookie("session", token, Math.min(result.expires_in || 28800, 28800)),
      ]);
    }
    if (!token)
      return action === "session"
        ? res.json({ user: null })
        : fail(401, "Sign in with GitHub to continue.");
    async function github(path) {
      return fetch("https://api.github.com/" + path, {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: "Bearer " + token,
          "User-Agent": "IssueTrace",
        },
        redirect: "error",
        signal: AbortSignal.timeout(16000),
      });
    }
    const profile = await github("user");
    if (profile.status === 401) {
      res.setHeader("Set-Cookie", cookie("session", "", 0));
      return fail(401, "Your session expired. Sign in again.");
    }
    if (!profile.ok) return fail(503, "GitHub is unavailable or rate-limited.");
    const { login } = await profile.json();
    if (!login) return fail(401, "Could not confirm this GitHub account.");
    if (action === "organizations") return res.json({ orgs });
    if (action === "issues") {
      const { repo, unlinked, unassigned, kind, days, page } = req.body;
      if (typeof repo !== "string" || repository(repo) !== repo)
        return fail(400, "Invalid repository.");
      const terms = ["repo:" + repo, "is:issue", "is:open", "is:public"];
      if (unlinked) terms.push("-linked:pr");
      if (unassigned) terms.push("no:assignee");
      if (
        ["bug", "enhancement", "documentation", "good first issue"].includes(
          kind,
        )
      )
        terms.push('label:"' + kind + '"');
      if ([7, 30, 90].includes(days))
        terms.push(
          "created:>=" +
            new Date(Date.now() - days * 86400000).toISOString().slice(0, 10),
        );
      const query = new URLSearchParams({
        q: terms.join(" "),
        sort: "updated",
        order: "desc",
        per_page: 50,
        page: Number.isInteger(page) && page >= 1 && page <= 20 ? page : 1,
      });
      const response = await github("search/issues?" + query);
      if (!response.ok)
        return fail(
          400,
          "GitHub search failed. Check the public repository or try again later.",
        );
      const data = await response.json();
      return res.json({
        total: data.total_count,
        partial: data.incomplete_results,
        items: data.items.map((i) => ({
          title: i.title,
          number: i.number,
          body: (i.body || "").slice(0, 4000),
          assigned: i.assignees.length,
          comments: i.comments,
          updated: i.updated_at,
          labels: i.labels.map((l) => l.name),
        })),
      });
    }
    return res.json({ user: login });
  } catch {
    return fail(502, "Could not reach GitHub. Please retry.");
  }
}
