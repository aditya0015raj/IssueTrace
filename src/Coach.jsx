import React, { useState, useEffect, useRef } from "react";
import { Workspace } from "./Workspace";
import analyze, { providers, groqModels } from "./analyze";
import { investigate, parse } from "./trace";
import { Link, Status, api } from "./shared";
import {
  Sparkles,
  ArrowRight,
  Download,
  Lightbulb,
  Code2,
  Copy,
  Check,
} from "lucide-react";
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
    r.number ? issueUrl(r) : r.repo,
    a?.hints
      ? a.hints.slice(0, r.visible).join("\n")
      : a
        ? "## Hypothesis\n" +
          a.cause +
          "\n\n## Suggested fix\n" +
          a.fix +
          "\n~~~diff\n" +
          a.patch +
          "\n~~~" +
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
        (f.report ? "" : sourceUrl(r, f)) +
        "\n~~~\n" +
        f.code +
        "\n~~~",
    ),
  ].join("\n\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([report], { type: "text/markdown" }),
  );
  link.download = "trace-" + (r.number || r.repo.split("/")[1]) + ".md";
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
export function Coach({ target, record, close }) {
  const [url, set] = useState(target?.number ? issueUrl(target) : ""),
    [r, result] = useState(null),
    [busy, status] = useState(""),
    [error, warn] = useState(""),
    [idx, pick] = useState(0),
    [provider, select] = useState("Groq"),
    [models, setModels] = useState(providers.Groq.models),
    [model, setModel] = useState(providers.Groq.models[0]),
    [loaded, setLoaded] = useState(false),
    answer = useRef(null),
    workspaceKey = useRef(""),
    [version, bump] = useState(0),
    [mode, choose] = useState("hints"),
    [visible, reveal] = useState(1);
  useEffect(() => {
    if (target?.number) trace(issueUrl(target));
    else if (target?.kind)
      result({
        ...target,
        body: target.detail + " " + target.step,
        evidence: [
          {
            path: target.path,
            start: target.line || 1,
            code: target.code,
            report: !target.line,
          },
        ],
      });
  }, []);
  async function trace(value) {
    warn("");
    result(null);
    pick(0);
    try {
      const { repo, number } = parse(value);
      const x = await investigate(value, status);
      result(x);
      record({ repo, number, title: x.title });
    } catch (e) {
      if (target?.number && value === issueUrl(target) && target.body?.trim()) {
        result({
          ...target,
          fallback: true,
          evidence: [
            {
              path: "Issue description",
              start: 1,
              code: target.body.slice(0, 2700),
              report: true,
            },
          ],
        });
      } else warn(e.message);
    } finally {
      status("");
    }
  }
  useEffect(() => {
    if (r?.analysis) answer.current?.focus();
  }, [r?.analysis]);
  async function refresh(e) {
    const field = e.currentTarget.form.elements.namedItem("apiKey");
    if (!field.reportValidity()) return;
    status("Loading Groq models");
    warn("");
    try {
      const ids = await groqModels(field.value.trim());
      setModels(ids);
      if (!ids.includes(model)) setModel(ids[0]);
      setLoaded(true);
    } catch (e) {
      warn(e.message);
    } finally {
      status("");
    }
  }
  async function generate(e) {
    e.preventDefault();
    const field = e.currentTarget.elements.namedItem("apiKey"),
      key = field.value.trim();
    const reuse = e.currentTarget.elements.namedItem("reuse").checked;
    if (busy) return;
    warn("");
    status("Checking your GitHub session");
    try {
      if (!(await api("session")).user) {
        window.dispatchEvent(new Event("expired"));
        return;
      }
      status(
        mode === "hints"
          ? "Preparing three hints"
          : "Drafting a change and regression test",
      );
      const analysis = await analyze(r, provider, key, mode, model);
      workspaceKey.current = reuse ? key : "";
      bump((v) => v + 1);
      field.value = "";
      pick(analysis.source);
      reveal(1);
      result({ ...r, analysis });
    } catch (e) {
      warn(e.message);
    } finally {
      status("");
    }
  }
  const a = r?.analysis,
    f = r?.evidence[idx];
  return (
    <div className="stack">
      {target && <button onClick={close}>← Back to results</button>}
      <div className="toolIntro jupiter">
        <h1>
          Issue <em>coach</em>
        </h1>
        <p>Inspect the evidence first. Choose how much help you want.</p>
      </div>
      {!target && (
        <form
          className="box searchline"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) trace(url.trim());
          }}
        >
          <input
            required
            aria-label="GitHub issue URL"
            placeholder="https://github.com/owner/repo/issues/123"
            value={url}
            onChange={(e) => set(e.target.value)}
          />
          <button type="submit" disabled={!!busy} className="primary">
            Trace issue <ArrowRight />
          </button>
        </form>
      )}
      {r && (
        <>
          <div className="box">
            <div className="between">
              <div className="meta">
                {r.repo} {r.number ? "#" + r.number : ""}
              </div>
              <button
                className="secondary"
                onClick={() => exportReport({ ...r, visible })}
              >
                <Download />
                Export .md
              </button>
            </div>
            <h2>{r.title}</h2>
            {r.number && <Link href={issueUrl(r)}>View issue</Link>}
            <details>
              <summary>Read report</summary>
              <p className="prewrap">{r.body}</p>
            </details>
            {r.fallback && (
              <p className="notice">
                No source excerpt available. Suggestions can only cite the issue
                description.
              </p>
            )}
            <div className="tags">
              {r.evidence.map((x, i) => (
                <button
                  className="skill"
                  key={i}
                  onClick={() => pick(i)}
                  aria-pressed={idx === i}
                >
                  {x.path.split("/").pop()}
                </button>
              ))}
            </div>
            {!f.report && (
              <Link href={sourceUrl(r, f)}>
                {f.path} · L{f.start}
              </Link>
            )}
            <Code
              code={f.code}
              start={f.start}
              quote={idx === a?.source ? a.quote : null}
            />
          </div>
          {a && (
            <div className="box stack">
              <div className="between">
                <h2 ref={answer} tabIndex={-1}>
                  {a.hints ? "Progressive hints" : "Proposed solution"}
                </h2>
                <small>{a.model}</small>
              </div>
              <button onClick={() => pick(a.source)}>
                Cited excerpt · {r.evidence[a.source].path}
              </button>
              {a.hints ? (
                <>
                  {a.hints.slice(0, visible).map((h, i) => (
                    <div key={i}>
                      <h3>Hint {i + 1}</h3>
                      <p>{h}</p>
                    </div>
                  ))}
                  {visible < 3 && (
                    <button
                      className="primary"
                      onClick={() => reveal(visible + 1)}
                    >
                      Reveal next hint <ArrowRight />
                    </button>
                  )}
                </>
              ) : (
                <>
                  <h3>Likely cause</h3>
                  <p>{a.cause}</p>
                  <h3>Suggested fix</h3>
                  <p>{a.fix}</p>
                  <h3>Proposed patch</h3>
                  <Code code={a.patch} />
                  <h3>Regression test</h3>
                  <Code code={a.test} />
                  <p>
                    Review this draft and run the tests locally before
                    submitting a change.
                  </p>
                </>
              )}
            </div>
          )}
          {a && (
            <Workspace
              key={provider + version}
              initialKey={workspaceKey}
              report={r}
              visible={visible}
              provider={provider}
              model={model}
            />
          )}
          <form className="box stack" autoComplete="off" onSubmit={generate}>
            <h2>Get suggestions</h2>
            <div className="duo">
              {[
                [
                  "hints",
                  Lightbulb,
                  "Progressive hints",
                  "Reveal one clue at a time.",
                ],
                [
                  "full",
                  Code2,
                  "Full solution",
                  "Get a proposed patch and test.",
                ],
              ].map(([id, Icon, title, body]) => (
                <button
                  key={id}
                  type="button"
                  className="tile"
                  disabled={!!busy}
                  aria-pressed={mode === id}
                  onClick={() => choose(id)}
                >
                  <Icon />
                  <span>
                    <strong>{title}</strong>
                    <p>{body}</p>
                  </span>
                </button>
              ))}
            </div>
            <div className="fields">
              <label>
                Provider
                <select
                  value={provider}
                  disabled={!!busy}
                  onChange={(e) => {
                    const next = e.target.value;
                    select(next);
                    setModels(providers[next].models);
                    setModel(providers[next].models[0]);
                    setLoaded(false);
                    warn("");
                  }}
                >
                  {Object.keys(providers).map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {provider} API key
                <input
                  key={provider}
                  name="apiKey"
                  readOnly={!!busy}
                  type="password"
                  autoComplete="off"
                  placeholder={providers[provider].prefix + "…"}
                  required
                  spellCheck={false}
                />
              </label>
            </div>
            <div className="modelRow">
              <label>
                Model
                <select
                  disabled={!!busy}
                  aria-label="Model"
                  value={model}
                  onChange={(e) => {
                    setModel(e.target.value);
                    warn("");
                  }}
                >
                  {models.map((id) => (
                    <option key={id} value={id}>
                      {id}
                    </option>
                  ))}
                </select>
              </label>
              {provider === "Groq" && (
                <button
                  type="button"
                  className="secondary"
                  disabled={!!busy}
                  onClick={refresh}
                >
                  Refresh models
                </button>
              )}
            </div>
            {provider === "Groq" && (
              <p className="hint" role="status">
                {loaded
                  ? "Loaded " +
                    models.length +
                    " models from Groq. Access depends on your plan."
                  : "Refresh with your Groq key to check the live list. Some presets require enterprise access or are in preview."}
              </p>
            )}
            <Link href={providers[provider].dashboard}>
              Get a {provider} key
            </Link>
            <p className="hint">
              Your browser sends the report, up to four excerpts and your key
              directly to {provider}. Your account may be charged. IssueTrace
              clears the key after success unless you opt in below. Check the
              project's AI rules first.
            </p>
            <div className="checks">
              <label>
                <input
                  type="checkbox"
                  key={provider}
                  name="reuse"
                  disabled={!!busy}
                />
                Keep my key for follow-up chat in this workspace
              </label>
            </div>
            <button type="submit" className="primary" disabled={!!busy}>
              <Sparkles />
              {mode === "hints" ? "Generate hints" : "Generate full solution"}
            </button>
          </form>
        </>
      )}
      <Status busy={busy} error={error} />
    </div>
  );
}
