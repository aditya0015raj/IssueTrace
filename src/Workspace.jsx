import React, { useState, useRef, useEffect } from "react";
import {
  MessageCircle,
  FlaskConical,
  Send,
  Play,
  Trash2,
  Sparkles,
} from "lucide-react";
import { api, Status } from "./shared";
import { followUp } from "./analyze";

const blank = { before: "", after: "", check: "" };
export function Workspace({ report, visible, provider, model, initialKey }) {
  const [tab, setTab] = useState("chat"),
    [messages, setMessages] = useState([]),
    [question, ask] = useState(""),
    [code, edit] = useState(blank),
    [results, setResults] = useState(null),
    [busy, status] = useState(""),
    [error, warn] = useState("");
  const field = useRef(),
    transcript = useRef(),
    pending = useRef(),
    worker = useRef(),
    timer = useRef();
  const hints = !!report.analysis.hints;
  function stop() {
    pending.current?.abort();
    worker.current?.terminate();
    clearTimeout(timer.current);
  }
  useEffect(() => {
    field.current.value = initialKey.current;
    initialKey.current = "";
    return stop;
  }, []);
  useEffect(() => {
    if (transcript.current)
      transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [messages, tab]);
  async function send(prepare) {
    const key = field.current.value.trim(),
      prompt = question.trim();
    if (busy || (!prepare && !prompt)) return;
    if (!key) {
      field.current.focus();
      warn("Enter your " + provider + " key to continue.");
      return;
    }
    if (!prepare && prompt.includes(key)) {
      warn("Remove your API key from the message.");
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    warn("");
    status(prepare ? "Preparing an example…" : "Thinking…");
    try {
      const session = await api("session");
      if (controller.signal.aborted) return;
      if (!session.user) {
        window.dispatchEvent(new Event("expired"));
        return;
      }
      const reply = await followUp({
        report,
        visible,
        provider,
        model,
        key,
        history: messages,
        question: prompt,
        prepare,
        signal: controller.signal,
      });
      if (prepare) {
        edit(reply);
        setResults(null);
      } else {
        setMessages([
          ...messages,
          { role: "user", content: prompt },
          { role: "assistant", content: reply },
        ]);
        ask("");
      }
    } catch (e) {
      warn(e.message);
    } finally {
      status("");
    }
  }
  function run() {
    warn("");
    setResults(null);
    status("Running both examples…");
    function finish(data) {
      clearTimeout(timer.current);
      worker.current?.terminate();
      status("");
      if (data.error) warn(data.error);
      else setResults(data);
    }
    try {
      const w = new Worker(new URL("./compare.worker.js", import.meta.url), {
        type: "module",
      });
      worker.current = w;
      w.onmessage = (e) => finish(e.data);
      w.onerror = () =>
        finish({ error: "Runner unavailable. Reload and try again." });
      timer.current = setTimeout(
        () =>
          finish({ error: "Runner timed out. Check the snippets for loops." }),
        10000,
      );
      w.postMessage(code);
    } catch {
      finish({ error: "This browser could not start the runner." });
    }
  }
  function switchTo(t) {
    setTab(t);
    warn("");
  }
  const reproduced = results?.before === "Fail" && results.after === "Pass";
  return (
    <section className="box stack solutionSpace" aria-label="Solution workspace">
      <div className="between">
        <h2>Work through it</h2>
        <div className="row">
          <button
            className="skill"
            aria-pressed={tab === "chat"}
            disabled={!!busy}
            onClick={() => switchTo("chat")}
          >
            <MessageCircle />
            Chat
          </button>
          {!hints && (
            <button
              className="skill"
              aria-pressed={tab === "test"}
              disabled={!!busy}
              onClick={() => switchTo("test")}
            >
              <FlaskConical />
              Test fix
            </button>
          )}
        </div>
      </div>
      <div className="modelRow">
        <label>
          {provider} workspace key
          <input
            ref={field}
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="Only needed for AI requests"
            readOnly={!!busy}
          />
        </label>
        <button
          className="secondary"
          disabled={!!busy}
          onClick={() => {
            field.current.value = "";
            setMessages([]);
            ask("");
            warn("");
          }}
        >
          <Trash2 />
          Clear chat & key
        </button>
      </div>
      <small>
        {model} · Key stays in this workspace until cleared or closed. AI
        requests send issue context to {provider} and may incur charges.
      </small>
      {tab === "chat" ? (
        <>
          <div className="thread" role="log" ref={transcript}>
            {!messages.length && (
              <p>
                {hints
                  ? "Ask about a revealed hint without giving away the answer."
                  : "Ask about the patch, edge cases or a failing test. Remove secrets before sharing logs."}
              </p>
            )}
            {messages.map(({ role, content }, i) => (
              <div key={i} className={role}>
                <strong>{role === "user" ? "You" : "Issue Coach"}</strong>
                <div className="prewrap">{content}</div>
              </div>
            ))}
          </div>
          <div className="row">
            {(hints
              ? ["Explain the latest hint", "What should I inspect next?"]
              : [
                  "Explain the patch",
                  "Which edge cases matter?",
                  "How do I test this locally?",
                ]
            ).map((q) => (
              <button
                className="skill"
                disabled={!!busy}
                key={q}
                onClick={() => ask(q)}
              >
                {q}
              </button>
            ))}
          </div>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              send(false);
            }}
          >
            <textarea
              aria-label="Message Issue Coach"
              rows={3}
              maxLength={3000}
              placeholder="Ask a follow-up…  Ctrl + Enter to send"
              value={question}
              disabled={!!busy}
              onChange={(e) => ask(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  send(false);
                }
              }}
            />
            <div className="between">
              <small>Last four exchanges included</small>
              <button className="primary" disabled={!!busy || !question.trim()}>
                <Send />
                Send
              </button>
            </div>
          </form>
        </>
      ) : (
        <>
          <h3>Compare behavior</h3>
          <p>
            Run one boolean check against two standalone JavaScript snippets.
            This tests a simplified example only. Run your repository’s tests to
            verify the actual patch.
          </p>
          <small>
            Local runs need no key. No network, imports, DOM or Node APIs.
            Review generated code before running.
          </small>
          {!Object.values(code).some(Boolean) && (
            <button
              className="secondary"
              disabled={!!busy}
              onClick={() => send(true)}
            >
              <Sparkles />
              Create example with AI
            </button>
          )}
          <div className="fields">
            {["before", "after", "check"].map((k) => (
              <label key={k}>
                {{ before: "Before", after: "After", check: "Shared check" }[k]}
                <textarea
                  spellCheck={false}
                  rows={k === "check" ? 3 : 8}
                  maxLength={12000}
                  value={code[k]}
                  disabled={!!busy}
                  placeholder={
                    {
                      before: "function first(a) { return a[0]; }",
                      after: "function first(a) { return a[0] ?? null; }",
                      check: "first([]) === null",
                    }[k]
                  }
                  onChange={(e) => {
                    edit({ ...code, [k]: e.target.value });
                    setResults(null);
                    warn("");
                  }}
                />
              </label>
            ))}
          </div>
          <div className="row">
            <button
              className="primary"
              disabled={!!busy || Object.values(code).some((v) => !v.trim())}
              onClick={run}
            >
              <Play />
              Run check
            </button>
            <button
              disabled={!!busy}
              onClick={() => {
                edit(blank);
                setResults(null);
                warn("");
              }}
            >
              Clear example
            </button>
          </div>
          {results && (
            <div className="comparison" role="status">
              <strong>Before · {results.before}</strong>
              <strong>After · {results.after}</strong>
              <p>
                {reproduced
                  ? "The example reproduces the failure and passes after the change."
                  : results.after === "Fail"
                    ? "The changed example still fails."
                    : results.before === "Pass" && results.after === "Pass"
                      ? "Both pass. Choose a check that exposes the bug."
                      : "Resolve the execution error before comparing behavior."}
              </p>
              <button
                className="secondary"
                onClick={() => {
                  ask(
                    (
                      "Help me interpret this local example.\nBefore: " +
                      results.before +
                      "\nAfter: " +
                      results.after +
                      "\nCheck: " +
                      code.check +
                      "\nOriginal:\n" +
                      code.before +
                      "\nChanged:\n" +
                      code.after
                    ).slice(0, 3000),
                  );
                  switchTo("chat");
                }}
              >
                Discuss results
              </button>
            </div>
          )}
        </>
      )}
      <Status busy={busy} error={error} />
    </section>
  );
}
