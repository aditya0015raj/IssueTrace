import { Sky, Figure } from "./Sky";
import React, { useState, useRef, useEffect } from "react";
import {
  Github,
  ScanLine,
  ArrowRight,
  BookOpen,
  GraduationCap,
  LockKeyhole,
  GitBranch,
  CheckCircle2,
  Globe2,
  CircleDot,
} from "lucide-react";
import { scan } from "./scan";
import { repository } from "../lib/public";
import { Status, Link, CopyButton } from "./shared";
export function Hero({ value, set, submit, busy, stop, compact }) {
  return (
    <div className={compact ? "hero compact" : "hero"}>
      <Sky scanning={!!busy} />
      <div className="heroText">
        <div className="kicker">
          <ScanLine /> Repository scanner
        </div>
        <h1>
          Discover <em>bugs.</em>
        </h1>
        <p>
          Check any public GitHub repository for broken links, missing assets,
          translation gaps and failed tests.
        </p>
      </div>
      <form
        className="repoForm"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) submit(value);
        }}
      >
        <Github />
        <input
          aria-label="GitHub repository"
          required
          value={value}
          disabled={!!busy}
          onChange={(e) => set(e.target.value)}
          placeholder="GitHub URL or owner/repo"
        />
        {busy ? (
          <button className="primary" type="button" onClick={stop}>
            Stop<span className="wideLabel">scan</span>
          </button>
        ) : (
          <button type="submit" className="primary">
            <span>
              Scan<span className="wideLabel"> repository</span>
            </span>{" "}
            <ArrowRight />
          </button>
        )}
      </form>
      <div className="examples">
        <span>Try</span>
        {["RocketChat/EmbeddedChat", "pallets/flask", "facebook/react"].map(
          (x) => (
            <button key={x} disabled={!!busy} onClick={() => submit(x)}>
              {x}
            </button>
          ),
        )}
      </div>
    </div>
  );
}
const cards = [
  [
    BookOpen,
    "Broken links & assets",
    "Find missing files and links that lead nowhere.",
  ],
  [Globe2, "Translation gaps", "Catch missing placeholders across languages."],
  [GitBranch, "Failed checks", "See which tests failed on the latest commit."],
];
function Results({ data, help }) {
  const [limit, more] = useState(8);
  const {
    repo,
    sha,
    findings,
    checked,
    count,
    truncated,
    skipped,
    issues,
    runs,
  } = data;
  return (
    <div className="stack">
      <div className="between">
        <div>
          <h2>{repo}</h2>
          <p>
            {count.toLocaleString()} files indexed · {checked} files read ·{" "}
            {data.front || 0} frontend files · {skipped} skipped
          </p>
        </div>
        <Link href={"https://github.com/" + repo + "/tree/" + sha}>
          {sha.slice(0, 7)}
        </Link>
      </div>
      {data.limited && (
        <p className="notice">
          Limited scan. The archive was unavailable or too large. Checked up to
          300 documents and locale files without frontend checks.
        </p>
      )}
      {data.capped && <p>Showing up to 100 potential problems.</p>}
      {truncated && (
        <p className="notice err">
          GitHub returned a partial tree. Missing link checks were skipped.
        </p>
      )}
      <div className="cardGrid">
        {cards.map(([Icon, title], i) => (
          <div className="card" key={title}>
            <span className="badgeIcon">
              <Icon />
            </span>
            <h3>
              {i === 2
                ? (runs?.length ?? "Unavailable")
                : findings.filter((f) =>
                    i ? f.kind === "Translation" : f.kind !== "Translation",
                  ).length}{" "}
              · {title}
            </h3>
          </div>
        ))}
      </div>
      {runs?.map((run, i) => (
        <div className="box between" key={i}>
          <span>Check failed · {run.name}</span>
          <Link href={run.url}>Review logs</Link>
        </div>
      ))}
      <h2>
        Potential bugs <small>{findings.length}</small>
      </h2>
      <p>
        {issues == null
          ? "Duplicate check unavailable."
          : "Compared titles with " + issues + " recently updated issues."}{" "}
        Verify each result before reporting. Failed checks may reflect setup
        problems.
      </p>
      {!findings.length && (
        <div className="box">
          <h3>No matching problems found</h3>
          <p>
            These checks cover frontend assets, Markdown destinations, supported
            JSON locale pairs and test runs on the current commit. Other bugs
            may still exist.
          </p>
        </div>
      )}
      {findings.slice(0, limit).map((item, i) => {
        const href =
          "https://github.com/" +
          repo +
          "/blob/" +
          sha +
          "/" +
          item.path.split("/").map(encodeURIComponent).join("/") +
          (item.line ? "#L" + item.line : "");
        const draft = [
          "# " + item.title,
          "Observed: " + item.detail,
          "To reproduce: " + item.step,
          "Expected: " + item.expected,
          "Source: " + href,
        ].join("\n\n");
        return (
          <div className="box" key={i}>
            <div className="meta">
              {item.kind} · {item.path}
              {item.line ? " · L" + item.line : ""}
            </div>
            <h3>{item.title}</h3>
            <p>{item.detail}</p>
            <details>
              <summary>How to verify</summary>
              <p>{item.step}</p>
              <p>{item.expected}</p>
              <Link href={href}>Open file</Link>
              {item.related.map((r) => (
                <Link
                  key={r.number}
                  href={"https://github.com/" + repo + "/issues/" + r.number}
                >
                  Possible duplicate #{r.number} · {r.title}
                </Link>
              ))}
              <Link
                href={
                  "https://github.com/" +
                  repo +
                  "/issues?q=" +
                  encodeURIComponent("is:issue " + item.path.split("/").pop())
                }
              >
                Search past reports
              </Link>
            </details>
            <div className="row">
              <CopyButton value={draft} text="Copy report draft" />
              <button
                className="primary"
                onClick={() => help({ ...item, repo, sha })}
              >
                AI suggestions <ArrowRight />
              </button>
            </div>
          </div>
        );
      })}
      {findings.length > limit && (
        <button className="secondary" onClick={() => more(limit + 8)}>
          Show more
        </button>
      )}
    </div>
  );
}
export function Discover({ go, user, help, history, save, initial }) {
  const [value, set] = useState(initial),
    [data, result] = useState(null),
    [busy, status] = useState(""),
    [error, warn] = useState("");
  const current = useRef(null);
  useEffect(() => () => current.current?.abort(), []);
  async function submit(raw) {
    const ctl = new AbortController();
    current.current = ctl;
    try {
      warn("");
      const repo = repository(raw);
      set(repo);
      result(null);
      const info = await scan(repo, status, ctl.signal);
      ctl.signal.throwIfAborted();
      result(info);
      save(
        [
          {
            repo,
            count: info.findings.length,
            date: new Date().toLocaleDateString(),
          },
          ...history.filter((h) => h.repo !== repo),
        ].slice(0, 10),
      );
    } catch (e) {
      if (!ctl.signal.aborted) warn(e.message);
    } finally {
      status("");
    }
  }
  return (
    <div className="stack">
      <Hero
        compact={!!data}
        {...{ value, set, submit, busy }}
        stop={() => current.current.abort()}
      />
      <Status busy={busy} error={error} />
      {data ? (
        <Results data={data} help={help} />
      ) : (
        <>
          <section className="checksOverview">
            <div className="sectionLabel">
              <h2>What we check</h2>
              <div />
              <span>
                <CheckCircle2 /> No sign-in required
              </span>
            </div>
            <div className="features">
              {cards.map(([, title, body], i) => (
                <article key={title}>
                  <Figure index={i} />
                  <div>
                    <h3>{title}</h3>
                    <p>{body}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
          <div className="explore">
            {[
              [
                CircleDot,
                "Find issues",
                "Browse by difficulty and PR activity",
                "issues",
              ],
              [
                GraduationCap,
                "GSoC explorer",
                "Match your skills with organizations",
                "gsoc",
              ],
            ].map(([Icon, title, desc, id]) => (
              <button key={id} onClick={() => go(id)}>
                <Icon />
                <span>
                  <strong>{title}</strong>
                  <span>{desc}</span>
                </span>
                {user ? <ArrowRight /> : <LockKeyhole />}
              </button>
            ))}
          </div>
          {user && history.length > 0 && (
            <>
              <h2>Recent scans</h2>
              {history.slice(0, 3).map((h) => (
                <button
                  key={h.repo}
                  disabled={!!busy}
                  className="box between"
                  onClick={() => submit(h.repo)}
                >
                  {h.repo}
                  <span>Scan again →</span>
                </button>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
