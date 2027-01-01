import { Readable } from "node:stream";
import { inspectArchive } from "../lib/archive.js";
import { repository } from "../lib/public.js";
export default async function handler(req, res) {
  if (
    req.method !== "POST" ||
    req.headers["x-issuetrace"] !== "1" ||
    !req.headers.origin ||
    new URL(req.headers.origin).host !== req.headers.host
  )
    return res.status(403).json({ error: "Use the IssueTrace app." });
  try {
    const repo = repository(req.body.repo),
      sha = req.body.sha;
    if (!/^[0-9a-f]{40}$/.test(sha)) throw Error("Invalid commit");
    const signal = AbortSignal.timeout(22000);
    const response = await fetch(
      "https://codeload.github.com/" + repo + "/tar.gz/" + sha,
      { signal, redirect: "error", headers: { "User-Agent": "IssueTrace" } },
    );
    if (!response.ok) throw Error("Archive unavailable");
    return res.json(
      await inspectArchive(Readable.fromWeb(response.body), signal),
    );
  } catch {
    return res
      .status(422)
      .json({ error: "Archive unavailable or exceeds scan limits." });
  }
}
