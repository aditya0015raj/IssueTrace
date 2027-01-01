const stop = new Set(
  "the and this that from with when for can not are was has have how what issue bug does should after before but using steps expected actual behavior reproduce version error".split(
    " ",
  ),
);
export function words(s) {
  return (
    s
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .toLowerCase()
      .match(/[a-z0-9]{3,}/g)
      ?.filter((w) => !stop.has(w))
      .map((w) => w.replace(/s$/, "")) || []
  );
}
// BM25 over source windows, with a separate boost for path matches.
export function rank(query, files) {
  const identifiers = new Set(
    query.toLowerCase().match(/[a-z0-9_]{5,}/g) || [],
  );
  const terms = [...new Set(words(query))].slice(0, 100);
  const docs = files.map((file) => {
    const tokens = words(file.code || "");
    const counts = new Map();
    for (const t of tokens) counts.set(t, (counts.get(t) || 0) + 1);
    const path = new Set(words(file.path));
    return { file, path, counts, size: tokens.length };
  });
  const avg = docs.reduce((n, d) => n + d.size, 0) / docs.length || 1;
  const weights = terms.map((t) =>
    Math.log(
      1 +
        (docs.length + 0.5) /
          (docs.filter((d) => d.counts.has(t) || d.path.has(t)).length + 0.5),
    ),
  );
  return docs
    .map((d) => {
      const stem = d.file.path.split("/").pop().split(".")[0].toLowerCase();
      let score = identifiers.has(stem) ? 12 : 0;
      const matches = [];
      terms.forEach((t, i) => {
        const f = d.counts.get(t) || 0;
        if (!f && !d.path.has(t)) return;
        matches.push(t);
        score +=
          weights[i] *
          ((d.path.has(t) ? 2 : 0) +
            (2.2 * f) / (f + 1.2 * (0.25 + (0.75 * d.size) / avg)));
      });
      return { ...d.file, score, matches };
    })
    .sort((a, b) => b.score - a.score);
}
export function windows(files) {
  return files.flatMap(({ path, code }) => {
    const lines = code.split("\n"),
      chunks = [];
    for (let i = 0; i < lines.length; i += 14) {
      chunks.push({
        path,
        start: i + 1,
        code: lines
          .slice(i, i + 18)
          .map((l) => l.slice(0, 220))
          .join("\n"),
      });
      if (i + 18 >= lines.length) break;
    }
    return chunks;
  });
}
export function parse(url) {
  const m = url
    .trim()
    .match(
      /^https:\/\/github\.com\/([\w-]+\/[\w.-]+)\/issues\/(\d+)\/?(?:[?#].*)?$/i,
    );
  if (!m || /\/\.{1,2}$/.test(m[1]))
    throw Error("Paste a public GitHub issue URL ending in /issues/123.");
  return { repo: m[1], number: m[2] };
}
export async function investigate(url, progress) {
  const { repo, number } = parse(url);
  async function get(path) {
    const res = await fetch(
      "https://api.github.com/repos/" + repo + "/" + path,
      { signal: AbortSignal.timeout(18000), credentials: "omit" },
    );
    if (!res.ok)
      throw Error(
        [403, 429].includes(res.status)
          ? "GitHub request limit reached. Try again later."
          : "GitHub could not read this public issue or source.",
      );
    return res.json();
  }
  progress("Reading issue");
  const issue = await get("issues/" + number);
  if (issue.pull_request)
    throw Error("Use an issue link instead of a pull request.");
  const title = issue.title,
    body = (issue.body || "").slice(0, 3000),
    query = title + " " + body;
  progress("Ranking source paths");
  const head = await get("commits/HEAD");
  const tree = await get("git/trees/" + head.sha + "?recursive=1");
  const paths = tree.tree.filter(
    (f) =>
      f.type === "blob" &&
      f.size > 0 &&
      f.size < 70000 &&
      /\.(?:[cm]?[jt]sx?|py|go|rs|rb|java|kt|vue|svelte|tsx|php|css|cpp|cs|c|swift)$/i.test(
        f.path,
      ) &&
      !/(^|\/)(vendor|dist|node_modules|build)\/|\.min\./.test(f.path),
  );
  const picks = rank(query, paths)
    .filter((f) => f.score > 0)
    .slice(0, 9);
  if (!picks.length)
    throw Error(
      "No supported source paths matched the issue. Try one naming a component or file.",
    );
  progress("Matching code excerpts");
  const files = [];
  for (let i = 0; i < picks.length; i += 3) {
    await Promise.all(
      picks.slice(i, i + 3).map(async (f) => {
        const blob = await get("git/blobs/" + f.sha);
        const code = new TextDecoder().decode(
          Uint8Array.from(atob(blob.content), (c) => c.charCodeAt(0)),
        );
        files.push({ path: f.path, code });
      }),
    );
  }
  const best = rank(
    query,
    windows(files.sort((a, b) => a.path.localeCompare(b.path))),
  );
  const evidence = best
    .filter((f, i) => best.findIndex((x) => x.path === f.path) === i)
    .slice(0, 4);
  if (!evidence.length) throw Error("No readable source lines found.");
  return {
    title,
    body,
    repo,
    number,
    evidence,
    sha: head.sha,
    count: paths.length,
    truncated: tree.truncated,
  };
}
