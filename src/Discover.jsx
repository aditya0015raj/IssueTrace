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
  ChevronRight,
  Globe2,
  CircleDot,
} from "lucide-react";
import { scan } from "./scan";
import { repository } from "../lib/public";
import { Status, Link, CopyButton } from "./shared";
function Artwork() {
  return (
    <svg
      aria-hidden="true"
      className="illustration"
      viewBox="0 0 420 210"
      fill="none"
    >
      <defs>
        <pattern id="grid" width="44" height="26" patternUnits="userSpaceOnUse">
          <path
            d="M0 0L44 26M44 0L0 26"
            stroke="#9380ff"
            strokeWidth=".55"
            opacity=".32"
          />
        </pattern>
        <linearGradient id="plate" x2=".8" y2=".9">
          <stop stopColor="#d3caff" />
          <stop offset=".5" stopColor="#9f8bff" />
          <stop offset="1" stopColor="#6443f2" />
        </linearGradient>
        <linearGradient id="side">
          <stop stopColor="#482bb2" />
          <stop offset=".52" stopColor="#825dfc" />
          <stop offset=".53" stopColor="#4f31d3" />
          <stop offset="1" stopColor="#a793ff" />
        </linearGradient>
        <linearGradient id="glass" x2=".95" y2="1">
          <stop stopColor="#6f5bf4" />
          <stop offset="1" stopColor="#231455" />
        </linearGradient>
      </defs>
      <rect width="420" height="210" fill="url(#grid)" />
      <g stroke="#9f94ff" strokeDasharray="4 4">
        <path d="M10 130l90-53 60 36M231 80l82-49 65 38M242 118l88 52 90-54M70 183l70-40" />
      </g>
      {[
        [100, 77],
        [313, 31],
        [378, 69],
        [330, 170],
        [70, 183],
      ].map(([x, y]) => (
        <g key={x}>
          <circle cx={x} cy={y} r="7" fill="#b7a9ff33" />
          <circle cx={x} cy={y} r="3" fill="#c9c0ff" />
        </g>
      ))}
      {[53, 27, 1].map((y, i) => (
        <g transform={"translate(0 " + y + ")"} key={i}>
          <path
            d="M95 81v12q0 5 7 9l90 47q10 5 20 0l91-47q7-4 7-9V81"
            fill="url(#side)"
            stroke="#bfb4ff"
          />
          <path
            d="M101 74l91-46q10-5 20 0l92 46q13 7 0 14l-92 47q-10 5-20 0l-91-47q-13-7 0-14Z"
            fill={i === 2 ? "url(#plate)" : "url(#glass)"}
            stroke="#e2d9ff"
            strokeWidth="1.7"
          />
          <path
            d="M114 99l16 8m6 3 6 3"
            stroke="#ccfff1"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      ))}
      <path
        d="M179 68l-34 5 10 19m67-24 30 17-34 6m-30 9 18-41"
        stroke="#fff"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <g transform="translate(282 86) rotate(-18)">
        <path
          d="M28 33l26 53"
          stroke="#ab96ff"
          strokeWidth="19"
          strokeLinecap="round"
        />
        <path
          d="M33 46l20 39"
          stroke="#7656ee"
          strokeWidth="13"
          strokeLinecap="round"
        />
        <circle r="45" cy="6" fill="#422698" stroke="#957cf9" strokeWidth="5" />
        <circle r="44" fill="url(#glass)" stroke="#efeaff" strokeWidth="6" />
        <circle r="37" stroke="#9981fc" strokeWidth="2" />
        <path
          d="M-20 -17h10m-10 0v10m40-10H10m10 0v10M-20 17h10m-10 0V7m40 10H10m10 0V7"
          stroke="#c8bfff"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path d="M-25 0H25" stroke="#67f6dc" strokeWidth="3" />
        <circle r="4" fill="#a2ffeb" />
      </g>
    </svg>
  );
}
export function Hero({ value, set, submit, busy, stop }) {
  return (
    <div className="hero">
      <Artwork />
      <div className="heroText">
        <div className="kicker">
          <i /> PUBLIC REPOSITORIES
        </div>
        <h1>Discover bugs</h1>
        <p>
          Find missing assets, broken links, translation gaps and failed checks
          across a GitHub repository.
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
          placeholder="Paste a GitHub URL or owner/repo"
        />
        {busy ? (
          <button className="primary" type="button" onClick={stop}>
            Stop scan
          </button>
        ) : (
          <button className="primary">
            <ScanLine />
            Scan repository
          </button>
        )}
      </form>
      <div className="examples">
        Try an example{" "}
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
    "Spot missing images, stylesheets and documentation links.",
  ],
  [
    Globe2,
    "Translation gaps",
    "Spot missing values like {name} in translated messages.",
  ],
  [
    GitBranch,
    "Failed checks",
    "Review recent test failures on the latest commit.",
  ],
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
                Get suggestions <ArrowRight />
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
        {...{ value, set, submit, busy }}
        stop={() => current.current.abort()}
      />
      <Status busy={busy} error={error} />
      {data ? (
        <Results data={data} help={help} />
      ) : (
        <>
          <div className="between">
            <h2>What we check</h2>
            <span className="quiet">
              <CheckCircle2 /> No sign-in needed
            </span>
          </div>
          <div className="cardGrid">
            {cards.map(([Icon, title, body], i) => (
              <div key={title} className={"card tone" + i}>
                <span className="badgeIcon">
                  <Icon />
                </span>
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            ))}
          </div>
          <h2>More ways to contribute</h2>
          <div className="duo">
            {[
              [
                CircleDot,
                "Find issues",
                "Filter by difficulty and linked pull requests.",
                "issues",
              ],
              [
                GraduationCap,
                "Explore GSoC",
                "Match your skills to open-source organizations.",
                "gsoc",
              ],
            ].map(([Icon, title, desc, id]) => (
              <button key={id} className="tile" onClick={() => go(id)}>
                <span className="badgeIcon">
                  <Icon />
                </span>
                <span>
                  <h3>
                    {title} {!user && <LockKeyhole />}
                  </h3>
                  <p>{desc}</p>
                </span>
                <ChevronRight />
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
