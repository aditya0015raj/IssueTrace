import analyze, { providers } from "./analyze.js";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  GitFork,
  Github,
  History,
  BookOpen,
  ArrowRight,
  ArrowUpRight,
  FileCode2,
  FlaskConical,
  Download,
  ScanSearch,
  Sparkles,
  X,
  ChevronRight,
  Copy,
  Check,
  CircleDot,
  GitBranch,
  LoaderCircle,
  Layers,
} from "lucide-react";
import "@fontsource-variable/inter";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "./style.css";
import { investigate } from "./trace";
import { sample } from "./sample";

function Circuit() {
  return (
    <svg className="art" viewBox="0 0 434 170" fill="none" aria-hidden="true">
      <defs>
        <pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse">
          <circle cx="7" cy="7" r=".9" fill="#47615c" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#dots)" />
      {[
        "M0 77H58Q72 77 82 67L121 28Q128 21 140 21H434",
        "M0 119H112Q126 119 136 109L157 88Q168 77 182 77H434",
        "M70 161H189Q202 161 212 151L275 88Q286 77 300 77H434",
        "M175 21H205Q219 21 229 31L317 119H434",
        "M0 49H48L132 133H434",
        "M337 77L393 21H434",
      ].map((d, i) => (
        <path key={i} d={d} stroke="#47605c" strokeWidth="1.5" />
      ))}
      <path
        d="M0 105H67Q80 105 90 95L125 60Q136 49 150 49H194Q207 49 217 59L253 95Q263 105 276 105H319Q333 105 343 95L380 58Q389 49 403 49H434"
        stroke="#c0f779"
        strokeWidth="3"
      />
      {[
        [63, 105],
        [161, 49],
        [267, 105],
        [396, 49],
        [205, 21],
        [319, 119],
        [133, 133],
        [337, 77],
      ].map(([x, y], i) => (
        <g key={i}>
          <circle
            cx={x}
            cy={y}
            r={i === 2 ? 18 : 6}
            fill="#142524"
            stroke={i < 4 ? "#c0f779" : "#66817a"}
            strokeWidth="2"
          />
          {i === 2 && (
            <>
              <circle cx={x} cy={y} r="29" stroke="#b7ff8344" />
              <path d="M259 105l6 6 10-12" stroke="#c0f779" strokeWidth="3" />
            </>
          )}
        </g>
      ))}
    </svg>
  );
}
const issueUrl = (r) => "https://github.com/" + r.repo + "/issues/" + r.number;
const sourceUrl = (r, f) =>
  "https://github.com/" +
  r.repo +
  "/blob/" +
  r.sha +
  "/" +
  f.path.split("/").map(encodeURIComponent).join("/") +
  "#L" +
  f.start +
  "-L" +
  (f.start + f.code.split("\n").length - 1);
function exportReport(r) {
  const a = r.analysis;
  const report = [
    "# " + r.title,
    r.demo ? "Illustrative example" : issueUrl(r),
    a
      ? "## Hypothesis\n" +
        a.cause +
        "\n\n## Suggested fix\n" +
        a.fix +
        "\n\n## Proposed test (unrun)\n~~~\n" +
        a.test +
        "\n~~~"
      : "Retrieval only",
    ...r.evidence.map(
      (f, i) =>
        "## " +
        f.path +
        (i === a?.source ? " (cited)" : "") +
        "\n" +
        (r.demo ? "" : sourceUrl(r, f)) +
        "\n~~~\n" +
        f.code +
        "\n~~~",
    ),
  ].join("\n\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([report], { type: "text/markdown" }),
  );
  link.download = "trace-" + r.number + ".md";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
function Code({ code, start = 1, quote }) {
  const [copied, set] = useState(false);
  return (
    <div className="code">
      <button
        title="Copy code"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code);
            set(true);
            setTimeout(() => set(false), 1300);
          } catch {
            window.prompt("Copy code", code);
          }
        }}
      >
        {copied ? <Check /> : <Copy />}
      </button>
      <pre>
        {code.split("\n").map((line, i) => (
          <div className={line.trim() === quote?.trim() ? "hit" : ""} key={i}>
            <em>{start + i}</em>
            {line
              .split(
                /('[^']*'|\b(?:function|return|const|if|import|export|await|async|def|let|class|from)\b)/g,
              )
              .map((t, j) =>
                j % 2 ? (
                  <span
                    key={j}
                    style={{ color: t.startsWith("'") ? "#c5ef97" : "#cbb1ff" }}
                  >
                    {t}
                  </span>
                ) : (
                  t
                ),
              )}
          </div>
        ))}
      </pre>
    </div>
  );
}
function App() {
  const [r, set] = useState(sample),
    [url, input] = useState(""),
    [idx, pick] = useState(0),
    [tab, select] = useState(0),
    [busy, status] = useState(""),
    [error, warn] = useState(""),
    [panel, show] = useState(""),
    [provider, setProvider] = useState("Groq"),
    [history, save] = useState(() => {
      try {
        return JSON.parse(localStorage.getItem("traces") || "[]");
      } catch {
        return [];
      }
    });
  useEffect(() => {
    const close = (e) => {
      if (e.key === "Escape") show("");
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  function open(result) {
    set(result);
    pick(result.analysis?.source ?? 0);
    select(0);
    show("");
    warn("");
  }
  function remember(items) {
    save(items);
    try {
      localStorage.setItem("traces", JSON.stringify(items));
    } catch {}
  }
  async function run(value) {
    show("");
    warn("");
    input(value);
    try {
      const data = await investigate(value, status);
      open(data);
      remember(
        [
          { url: issueUrl(data), title: data.title },
          ...history.filter((h) => h.url !== issueUrl(data)),
        ].slice(0, 8),
      );
    } catch (e) {
      warn(e.message);
    } finally {
      status("");
    }
  }
  async function generate(e) {
    e.preventDefault();
    const field = e.currentTarget.elements.namedItem("apiKey");
    const key = field.value.trim();
    field.value = "";
    show("");
    status("Verifying AI findings");
    warn("");
    try {
      const data = await analyze(r, provider, key);
      open({ ...r, analysis: data });
    } catch (e) {
      warn(e.message);
    } finally {
      status("");
    }
  }
  const f = r.evidence[idx],
    a = r.analysis,
    primary = idx === a?.source;
  return (
    <>
      <header>
        <div className="wrap">
          <nav>
            <strong>
              <GitFork />
              IssueTrace
            </strong>
            <button onClick={() => show("How it works")}>
              <BookOpen />
              Guide
            </button>
            <button disabled={!!busy} onClick={() => show("Recent traces")}>
              <History />
              History
            </button>
          </nav>
          <div className="hero">
            <Circuit />
            <div className="eyebrow">
              <i /> GITHUB ISSUE INVESTIGATOR
            </div>
            <h1>
              Trace a bug to its source<span>.</span>
            </h1>
            <p>
              Find relevant code, inspect the evidence and draft a regression
              test.
            </p>
          </div>
          <form
            className="search"
            onSubmit={(e) => {
              e.preventDefault();
              run(url);
            }}
          >
            <Github />
            <input
              aria-label="Public GitHub issue URL"
              placeholder="https://github.com/owner/repo/issues/123"
              required
              value={url}
              onChange={(e) => input(e.target.value)}
            />
            <button disabled={!!busy}>
              {busy ? (
                <LoaderCircle className="spin" />
              ) : (
                <>
                  Trace issue <ArrowRight />
                </>
              )}
            </button>
          </form>
          <div className="foot">
            <span>Public repositories only</span>
            <button
              disabled={!!busy}
              onClick={() => {
                input("");
                open(sample);
              }}
            >
              Load example <ArrowUpRight />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {(error || busy) && (
          <p role="status" className="notice">
            {busy || error + " Previous trace shown below."}
          </p>
        )}
        <div className="head">
          <div>
            <div className="meta">
              <CircleDot />
              {r.demo ? (
                r.repo
              ) : (
                <a href={issueUrl(r)} target="_blank" rel="noreferrer">
                  {r.repo}
                </a>
              )}{" "}
              #{r.number}{" "}
              <b>{r.demo ? "Example" : a ? a.model : "Retrieval only"}</b>
            </div>
            <h2>{r.title}</h2>
          </div>
          <button className="outline" onClick={() => exportReport(r)}>
            <Download />
            Export .md
          </button>
        </div>
        <div className="grid">
          <aside>
            <h3>
              <Layers />
              Ranked files <small>{r.evidence.length}</small>
            </h3>
            {r.evidence.map((file, i) => (
              <button
                key={file.path}
                className={idx === i ? "chosen" : ""}
                onClick={() => {
                  pick(i);
                  select(0);
                }}
              >
                <FileCode2 />
                <div>
                  <strong>{file.path.split("/").pop()}</strong>
                  <sub>
                    {file.path.split("/").slice(0, -1).join("/") || "Root"}
                  </sub>
                </div>
                <ChevronRight />
              </button>
            ))}
            <div className="keywords">
              <label>Matched terms</label>
              {f.matches.slice(0, 6).map((m) => (
                <code key={m}>{m}</code>
              ))}
            </div>
            {!r.demo && (
              <p>
                {r.count} eligible paths{r.truncated ? " (partial tree)" : ""} ·{" "}
                <GitBranch /> {r.sha.slice(0, 7)}
              </p>
            )}
          </aside>
          <article>
            <div className="tabs">
              {["Findings", "Source", "Test draft"].map((name, i) => {
                const Icon = [ScanSearch, FileCode2, FlaskConical][i];
                return (
                  <button
                    key={i}
                    aria-pressed={tab === i}
                    onClick={() => select(i)}
                  >
                    <Icon />
                    {name}
                  </button>
                );
              })}
            </div>
            <section>
              {tab === 2 && a ? (
                <>
                  <h3>Regression test</h3>
                  <p>
                    Proposed for {r.evidence[a.source].path}. Review imports and
                    run locally.
                  </p>
                  <Code code={a.test} />
                </>
              ) : (
                <>
                  {tab !== 1 && (
                    <>
                      <h3>
                        <Sparkles />
                        {primary
                          ? "Likely cause"
                          : tab === 2
                            ? "Generate a test draft"
                            : "Source match"}
                      </h3>
                      <p>
                        {primary
                          ? a.cause
                          : a
                            ? "This excerpt shares terms with the report. The hypothesis cites another file."
                            : "Review these matching lines or generate a hypothesis and test from the ranked excerpts."}
                      </p>
                      {!a && (
                        <button
                          className="ai"
                          disabled={!!busy}
                          onClick={() => show("AI analysis")}
                        >
                          <Sparkles />
                          Generate analysis
                        </button>
                      )}
                      {a && !primary && (
                        <button className="ai" onClick={() => pick(a.source)}>
                          View cited file <ArrowRight />
                        </button>
                      )}
                    </>
                  )}
                  <div className="bar">
                    <FileCode2 />
                    {f.path.split("/").pop()}{" "}
                    <span>
                      L{f.start}–{f.start + f.code.split("\n").length - 1}
                    </span>
                    {!r.demo && (
                      <a
                        href={sourceUrl(r, f)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        GitHub <ArrowUpRight />
                      </a>
                    )}
                  </div>
                  <Code
                    code={f.code}
                    start={f.start}
                    quote={primary ? a.quote : null}
                  />
                  {primary && tab === 0 && (
                    <>
                      <h3 className="fix">
                        <Check />
                        Suggested fix
                      </h3>
                      <p>{a.fix}</p>
                    </>
                  )}
                  {tab === 1 && (
                    <>
                      <h3 className="fix">Issue description</h3>
                      <p>{r.body || "No description."}</p>
                    </>
                  )}
                </>
              )}
            </section>
          </article>
        </div>
      </main>
      {panel && (
        <div className="shade" onClick={() => show("")}>
          <article
            role="dialog"
            aria-label={panel}
            onClick={(e) => e.stopPropagation()}
          >
            <button aria-label="Close" onClick={() => show("")}>
              <X />
            </button>
            <h2>{panel}</h2>
            {panel === "Recent traces" ? (
              <>
                {history.map((h) => (
                  <button
                    className="recent"
                    key={h.url}
                    onClick={() => run(h.url)}
                  >
                    {h.title}
                    <ArrowRight />
                  </button>
                ))}
                {history.length ? (
                  <button className="ai" onClick={() => remember([])}>
                    Clear history
                  </button>
                ) : (
                  <p>Traced issue links will appear here on this device.</p>
                )}
              </>
            ) : panel === "AI analysis" ? (
              <form autoComplete="off" onSubmit={generate}>
                <p>
                  Use your own API key. Your provider may charge your account
                  for this request.
                </p>
                <label htmlFor="provider">Provider and model</label>
                <select
                  id="provider"
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                >
                  {Object.entries(providers).map(([name, p]) => (
                    <option key={name} value={name}>
                      {name} · {p.model}
                    </option>
                  ))}
                </select>
                <label htmlFor="apiKey">{provider} API key</label>
                <input
                  key={provider}
                  id="apiKey"
                  type="password"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  name="apiKey"
                  placeholder={providers[provider].prefix + "…"}
                  required
                />
                <a
                  className="keys"
                  href={providers[provider].dashboard}
                  target="_blank"
                  rel="noreferrer"
                >
                  Get a {provider} key <ArrowUpRight />
                </a>
                <p>
                  Your browser sends the key, public issue and up to four code
                  excerpts directly to {provider}. IssueTrace doesn't save your
                  key. Use a restricted key on a trusted device.
                </p>
                <button className="ai">
                  Generate with {provider} <ArrowRight />
                </button>
              </form>
            ) : (
              <>
                <h3>01 · Paste a public issue</h3>
                <p>
                  Choose a bug report that names a file or component. The
                  example uses fictional code and a hand-written diagnosis.
                </p>
                <h3>02 · Inspect the match</h3>
                <p>
                  IssueTrace ranks paths on the default branch, reads up to nine
                  files and scores overlapping excerpts with BM25. A match is a
                  lead, not proof.
                </p>
                <h3>03 · Check the hypothesis</h3>
                <p>
                  Bring your own Groq or OpenAI key for each request. AI
                  analysis cites a verified line and drafts a test. Review both
                  before using them. Export the report as Markdown.
                </p>
              </>
            )}
          </article>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
