import React, { useState, useEffect, useRef } from "react";
import {
  ArrowUpRight,
  LoaderCircle,
  X,
  Copy,
  Check,
  Github,
} from "lucide-react";
export async function api(action, params = {}) {
  const response = await fetch("/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-IssueTrace": "1" },
    body: JSON.stringify({ action, ...params }),
  });
  const data = await response.json();
  if (response.status === 401) window.dispatchEvent(new Event("expired"));
  if (!response.ok) throw Error(data.error || "Request failed. Try again.");
  return data;
}
export function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialogBody">
        {title === "Sign in with GitHub" && (
          <img className="authPlanet" alt="" src="/saturn.webp" />
        )}
        <div className="between">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Link({ href, children }) {
  if (!href || !href.startsWith("https://")) return null;
  return (
    <a target="_blank" rel="noreferrer" href={href}>
      {children}
      <ArrowUpRight />
    </a>
  );
}
export function Status({ busy, error }) {
  return busy ? (
    <p className="notice" role="status">
      <LoaderCircle className="spin" />
      {busy}
    </p>
  ) : error ? (
    <p className="notice err" role="alert">
      {error}
    </p>
  ) : null;
}
export function CopyButton({ value, text }) {
  const [ok, set] = useState(false);
  return (
    <button
      className="secondary"
      title="Copy"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          set(true);
          setTimeout(() => set(false), 1700);
        } catch {
          window.prompt("Copy this text", value);
        }
      }}
    >
      {ok ? <Check /> : <Copy />}
      {ok ? "Copied" : text}
    </button>
  );
}
export function Login({ close, success }) {
  const [device, set] = useState(null),
    [err, warn] = useState(""),
    [busy, status] = useState("");
  async function start() {
    status("Requesting a code");
    warn("");
    try {
      set(await api("start"));
    } catch (e) {
      warn(e.message);
    } finally {
      status("");
    }
  }
  useEffect(() => {
    if (!device) return;
    let active = true,
      delay = device.interval + 1,
      timer;
    const until = Date.now() + device.expires * 1000;
    async function poll() {
      try {
        if (Date.now() > until) throw Error("Code expired. Please try again.");
        const data = await api("poll");
        if (!active) return;
        if (data.user) return success(data.user);
        if (data.slow) delay += 5;
        timer = setTimeout(poll, delay * 1000);
      } catch (e) {
        if (active) {
          warn(e.message);
          set(null);
        }
      }
    }
    timer = setTimeout(poll, delay * 1000);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [device]);
  return (
    <Modal title="Sign in with GitHub" close={close}>
      {!device ? (
        <>
          <p>
            Unlock issue search, GSoC matches and AI guidance. IssueTrace
            requests your public profile only. It can’t write to repositories.
          </p>
          <p>
            Get a one-time code here, then approve it on GitHub. Come back to
            this tab when you’re done.
          </p>
          <button disabled={!!busy} className="primary" onClick={start}>
            <Github />
            Get GitHub code
          </button>
        </>
      ) : (
        <>
          <p>
            1. Copy the code below. Only use codes you requested on this page.
          </p>
          <div className="between pin">
            <strong>{device.code}</strong>
            <CopyButton value={device.code} text="Copy code" />
          </div>
          <p>
            2. Open GitHub, enter the code and approve IssueTrace. Then return
            to this tab.
          </p>
          <Link href="https://github.com/login/device">Open GitHub</Link>
          <Status busy="Waiting for GitHub approval" />
        </>
      )}
      <Status busy={busy} error={err} />
    </Modal>
  );
}
export function useList(name) {
  const [items, set] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(name)) || [];
    } catch {
      return [];
    }
  });
  function save(next) {
    set(next);
    try {
      localStorage.setItem(name, JSON.stringify(next));
    } catch {}
  }
  return [items, save];
}
