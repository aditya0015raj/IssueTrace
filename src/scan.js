import { words } from "./trace.js";
const locale =
  /(^|\/)(locales?|i18n|translations?|lang|languages?)\/(en(?:[-_]US)?|[a-z]{2}(?:[-_][A-Za-z]{2})?)(?=\/|\.json$)/i;
export const filesToCheck = (files) =>
  files.filter(
    (f) =>
      /\.(md|mdx|markdown)$/i.test(f.path) ||
      (locale.test(f.path) && f.path.endsWith(".json")),
  );
export function resolvePath(file, href) {
  const dirs = file.split("/").slice(0, -1);
  for (const item of href.split("/")) {
    if (!item || item === ".") continue;
    if (item === "..") {
      if (!dirs.length) return null;
      dirs.pop();
    } else dirs.push(item);
  }
  return dirs.join("/");
}
export function inspectLinks(file, body, paths) {
  const rows = [];
  let fence = false;
  body.split("\n").forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) {
      fence = !fence;
      return;
    }
    if (fence || /^    |^\s*<!--/.test(line)) return;
    for (const m of line
      .replace(/`[^`]*`/g, "")
      .matchAll(/\]\(\s*<?([^\s)#?>]+)/g)) {
      let href;
      try {
        href = decodeURIComponent(m[1]);
      } catch {
        continue;
      }
      if (
        !/\.(?:mdx?|markdown|png|jpe?g|svg|gif|webp|pdf|txt)$/i.test(href) ||
        /^[\/]|[:{}$<>*]/.test(href)
      )
        continue;
      const target = resolvePath(file, href);
      if (!target || paths.has(target)) continue;
      rows.push({
        path: file,
        line: i + 1,
        kind: "Broken link",
        title:
          "Missing " + href.split("/").pop() + " in " + file.split("/").pop(),
        detail:
          "The relative link points to " +
          target +
          ", which is absent from this commit.",
        step:
          "Open " +
          file +
          " on GitHub and follow " +
          href +
          ". Check whether the site generates the destination.",
        expected: "The link opens its intended destination.",
        code: line.slice(0, 230),
      });
    }
  });
  return rows;
}
export function strings(value, map = new Map(), prefix = "", depth = 0) {
  if (depth > 16) return map;
  if (typeof value === "string") map.set(prefix, value);
  else if (value && typeof value === "object")
    for (const [name, v] of Object.entries(value))
      strings(v, map, prefix ? prefix + "." + name : name, depth + 1);
  return map;
}
export function compareLocales(data) {
  const bases = new Map(),
    result = [];
  for (const [path, values] of data) {
    const match = path.match(locale);
    if (match && /^en([-_]us)?$/i.test(match[3]))
      bases.set(path.replace(locale, "$1$2/*"), { path, values });
  }
  for (const [path, target] of data) {
    const base = bases.get(path.replace(locale, "$1$2/*"));
    if (!base || base.path === path) continue;
    for (const [key, str] of base.values) {
      if (!target.has(key)) continue;
      for (const name of new Set(
        str.match(/\{\{\s*\w+\s*\}\}|\{\w+\}/g) || [],
      )) {
        if (
          target.get(key).replace(/\s/g, "").includes(name.replace(/\s/g, ""))
        )
          continue;
        result.push({
          kind: "Translation",
          title:
            "Missing " + name + " in " + path.split("/").slice(-2).join("/"),
          path,
          detail:
            "The English string " +
            key +
            " in " +
            base.path +
            " contains " +
            name +
            " but its translation omits it.",
          step:
            "Compare the two messages for " +
            key +
            " and display both locales with a sample value.",
          expected:
            "Both locales preserve the required dynamic value. Check for intentional differences.",
          code: target.get(key).slice(0, 200),
        });
      }
    }
  }
  return result;
}
export function duplicates(item, issues) {
  const terms = new Set(words(item.title + " " + item.path.split("/").pop()));
  return issues
    .map((i) => ({
      ...i,
      similarity: [...new Set(words(i.title))].filter((w) => terms.has(w))
        .length,
    }))
    .filter((x) => x.similarity >= 2)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 3);
}
export async function scan(repo, progress, signal) {
  const api = "https://api.github.com/repos/" + repo + "/";
  async function load(url, raw = false) {
    const res = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(22000)]),
      credentials: "omit",
    });
    if (!res.ok)
      throw Error(
        [403, 429].includes(res.status)
          ? "GitHub rate limit reached. Retry later."
          : "Could not read this repository. Check that it is public and has a default branch.",
      );
    return raw ? res.text() : res.json();
  }
  progress("Reading the default branch");
  const head = await load(api + "commits/HEAD");
  const sha = head.sha;
  const recent = load(api + "issues?state=all&sort=updated&per_page=100")
    .then((items) =>
      items
        .filter((i) => !i.pull_request)
        .map((i) => ({ title: i.title, number: i.number })),
    )
    .catch(() => null);
  const runs = load(api + "actions/runs?head_sha=" + sha + "&per_page=100")
    .then((data) =>
      data.workflow_runs
        .filter(
          (r) =>
            r.conclusion === "failure" &&
            /test|spec|integration|e2e|\bci\b/i.test(r.name),
        )
        .map((r) => ({ name: r.name, url: r.html_url })),
    )
    .catch(() => null);

  progress("Checking repository files and frontend assets");
  let archive;
  try {
    const response = await fetch("/api/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-IssueTrace": "1" },
      body: JSON.stringify({ repo, sha }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(26000)]),
    });
    if (response.ok) archive = await response.json();
  } catch {
    signal.throwIfAborted();
  }
  if (archive?.findings) {
    const issues = await recent;
    return {
      ...archive,
      repo,
      sha,
      issues: issues?.length,
      runs: await runs,
      findings: archive.findings.map((f) => ({
        ...f,
        related: duplicates(f, issues || []),
      })),
    };
  }
  progress("Using the GitHub file tree for a limited scan");
  const tree = await load(api + "git/trees/" + sha + "?recursive=1");
  const files = tree.tree.filter((f) => f.type === "blob");
  const paths = new Set(files.map((f) => f.path)),
    checks = filesToCheck(files);
  const data = new Map(),
    findings = [];
  let done = 0,
    skipped = 0;
  let next = 0;
  async function worker() {
    while (next < Math.min(300, checks.length)) {
      signal.throwIfAborted();
      const file = checks[next++];
      try {
        if (
          file.size > 1500000 ||
          file.mode === "120000" ||
          (tree.truncated && !file.path.endsWith(".json"))
        ) {
          skipped++;
          continue;
        }
        const url =
          "https://raw.githubusercontent.com/" +
          repo +
          "/" +
          sha +
          "/" +
          file.path.split("/").map(encodeURIComponent).join("/");
        const body = await load(url, true);
        if (file.path.endsWith(".json"))
          data.set(file.path, strings(JSON.parse(body)));
        else findings.push(...inspectLinks(file.path, body, paths));
      } catch {
        signal.throwIfAborted();
        skipped++;
      } finally {
        progress(
          "Checked " +
            ++done +
            " of " +
            Math.min(300, checks.length) +
            " documentation and locale files",
        );
      }
    }
  }
  await Promise.all(Array.from({ length: 5 }, worker));
  findings.push(...compareLocales(data));
  const issues = await recent;
  return {
    repo,
    sha,
    count: files.length,
    checked: done - skipped,
    limited: true,
    skipped: skipped + checks.length - done,
    truncated: tree.truncated,
    issues: issues?.length,
    runs: await runs,
    findings: findings
      .sort((a, b) => a.path.localeCompare(b.path))
      .map((f) => ({ ...f, related: duplicates(f, issues || []) })),
  };
}
