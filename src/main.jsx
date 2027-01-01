import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Github,
  LogOut,
  ScanSearch,
  CircleDot,
  GraduationCap,
  BookOpen,
  Sparkles,
  Bookmark,
  History,
  Moon,
  Sun,
  ChevronRight,
  Menu,
  X,
  HelpCircle,
  ArrowRight,
} from "lucide-react";
import "@fontsource-variable/inter";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./style.css";
import { api, Login, Modal, useList } from "./shared";
import { Discover } from "./Discover";
import { Issues, Orgs, IssueCard } from "./Members";
import { Coach } from "./Coach";
const routes = [
  ["discover", "Discover bugs", ScanSearch],
  ["issues", "Find issues", CircleDot],
  ["coach", "Issue coach", Sparkles],
  ["gsoc", "GSoC explorer", GraduationCap],
  ["saved", "Bookmarks", Bookmark],
  ["history", "History", History],
];
function App() {
  const [user, sign] = useState(""),
    [page, route] = useState("discover"),
    [login, prompt] = useState(null),
    [guide, show] = useState(false),
    [dark, theme] = useState(
      () => localStorage.getItem("sky-theme") !== "light",
    ),
    [menu, expand] = useState(false),
    [target, select] = useState(null),
    [repo, fill] = useState(""),
    [history, save] = useList("scans"),
    [error, warn] = useState("");
  useEffect(() => {
    const expired = () => {
      sign("");
      route("discover");
      select(null);
      prompt(null);
      warn("Sign in again to use member tools.");
    };
    window.addEventListener("expired", expired);
    api("session")
      .then((x) => sign(x.user || ""))
      .catch(() =>
        warn("Could not check GitHub login. Guest scans are available."),
      );
    return () => window.removeEventListener("expired", expired);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("sky-theme", dark ? "dark" : "light");
  }, [dark]);
  function go(id, authenticated = user) {
    expand(false);
    warn("");
    if (!authenticated && id !== "discover") {
      prompt({ id });
      return;
    }
    route(id);
    select(null);
    window.scrollTo(0, 0);
  }
  function help(row) {
    if (!user) {
      prompt({ id: page, row });
      return;
    }
    select(row);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    const esc = (e) => {
      if (e.key === "Escape") expand(false);
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  return (
    <>
      <div className="workspace">
        {menu && (
          <button
            className="scrim"
            aria-label="Dismiss menu"
            onClick={() => expand(false)}
          />
        )}
        <header>
          <div className="top">
            <button className="brand" onClick={() => go("discover")}>
              <img alt="" src="/mark.svg" />
              IssueTrace
            </button>
            <nav className={menu ? "show" : ""}>
              {routes.map(([id, name, Icon], i) => (
                <button
                  key={id}
                  title={name}
                  aria-label={name}
                  aria-current={page === id ? "page" : undefined}
                  onClick={() => go(id)}
                >
                  <Icon />
                  <span>{i === 0 ? "Discover" : name}</span>
                </button>
              ))}
              <button
                className="mobile"
                onClick={() => {
                  expand(false);
                  show(true);
                }}
              >
                <BookOpen />
                Beginner guide
              </button>
            </nav>
            <div className="actions">
              <button
                className="guide"
                title="Beginner guide"
                aria-label="Beginner guide"
                onClick={() => show(true)}
              >
                <HelpCircle />
              </button>
              <button
                className="mode"
                title={dark ? "Light mode" : "Dark mode"}
                aria-label={dark ? "Light mode" : "Dark mode"}
                onClick={() => theme(!dark)}
              >
                {dark ? <Sun /> : <Moon />}
              </button>
              {user ? (
                <>
                  <strong>@{user}</strong>
                  <button
                    title="Sign out"
                    onClick={async () => {
                      try {
                        await api("logout");
                        sign("");
                        go("discover");
                      } catch {
                        warn("Could not sign out. Please retry.");
                      }
                    }}
                  >
                    <LogOut />
                  </button>
                </>
              ) : (
                <button className="signin" onClick={() => prompt({ id: page })}>
                  <Github />
                  <span>
                    Sign in<span className="long"> with GitHub</span>
                  </span>
                </button>
              )}
              <button
                className="mobile"
                aria-label={menu ? "Close menu" : "Menu"}
                aria-expanded={menu}
                onClick={() => expand(!menu)}
              >
                {menu ? <X /> : <Menu />}
              </button>
            </div>
          </div>
        </header>
        <main className={page === "discover" && !target ? "landing" : "inner"}>
          {error && <p className="notice err">{error}</p>}
          <div hidden={!!target}>
            {page === "discover" && (
              <Discover {...{ go, user, help, history, save, initial: repo }} />
            )}
            {user && (
              <Member
                key={user}
                {...{
                  user,
                  page,
                  history,
                  save,
                  repo,
                  help,
                  go,
                  fill,
                  target,
                  select,
                }}
              />
            )}
          </div>
          {user && target && (
            <Coach
              target={target}
              close={() => select(null)}
              record={(row) => addRecord(user, row)}
            />
          )}
        </main>
        <footer>
          <button onClick={() => show(true)}>
            <BookOpen />
            First contribution guide <ArrowRight />
          </button>
          <span>IssueTrace</span>
        </footer>
      </div>
      {login && (
        <Login
          close={() => prompt(null)}
          success={(username) => {
            sign(username);
            go(login.id, username);
            if (login.row) select(login.row);
            prompt(null);
          }}
        />
      )}
      {guide && (
        <Modal title="Your first contribution" close={() => show(false)}>
          <h3>1. Pick a project</h3>
          <p>
            Use GSoC explorer to match your skills, or start with a project you
            already use. Read its CONTRIBUTING file and AI policy.
          </p>
          <h3>2. Verify the problem</h3>
          <p>
            Scan a public repository for broken links and translations. A scan
            is a lead. Reproduce it and search existing reports first.
          </p>
          <h3>3. Check who’s working on it</h3>
          <p>
            Find an unassigned issue without a linked pull request. Check
            comments, follow the project’s claiming rules and wait for any
            required approval.
          </p>
          <h3>4. Make a small change</h3>
          <p>
            Use the coach for a hint if permitted. Write a test, fix the issue
            on a branch and open a pull request explaining what changed.
          </p>
          <button className="primary" onClick={() => show(false)}>
            Got it
          </button>
        </Modal>
      )}
    </>
  );
}
function addRecord(user, row) {
  const name = "history-" + user;
  try {
    const rows = JSON.parse(localStorage.getItem(name) || "[]");
    localStorage.setItem(
      name,
      JSON.stringify(
        [
          row,
          ...rows.filter((x) => x.repo !== row.repo || x.number !== row.number),
        ].slice(0, 15),
      ),
    );
  } catch {}
}
function Member({ user, page, history, save, repo, help, go, fill }) {
  const [saved, keep] = useList("bookmarks-" + user);
  const toggle = (i) =>
    keep(
      saved.some((s) => s.number === i.number && s.repo === i.repo)
        ? saved.filter((s) => s.number !== i.number || s.repo !== i.repo)
        : [i, ...saved].slice(0, 60),
    );
  const props = { open: help, toggle, saved };
  if (page === "issues") return <Issues initial={repo} {...props} />;
  if (page === "gsoc")
    return (
      <Orgs
        find={(name) => {
          fill(name);
          go("issues");
        }}
      />
    );
  if (page === "coach") return <Coach record={(row) => addRecord(user, row)} />;
  if (page === "saved")
    return (
      <div className="stack">
        <h1>Bookmarks</h1>
        <p>
          Saved issue snapshots on this device. Check GitHub for current status.
        </p>
        {!saved.length && (
          <button className="primary" onClick={() => go("issues")}>
            Find an issue <ArrowRight />
          </button>
        )}
        {saved.map((i) => (
          <IssueCard key={i.repo + i.number} issue={i} {...props} />
        ))}
      </div>
    );
  if (page === "history")
    return <HistoryPage {...{ user, history, save, fill, go, help }} />;
  return null;
}
function HistoryPage({ user, history, save, fill, go, help }) {
  const [traces, clear] = useList("history-" + user);
  return (
    <div className="stack">
      <div className="between">
        <h1>History</h1>
        <button
          onClick={() => {
            save([]);
            clear([]);
          }}
        >
          Clear history
        </button>
      </div>
      <h2>Repository scans on this device</h2>
      {!history.length && <p>No scans yet.</p>}
      {history.map((i) => (
        <button
          className="box between"
          key={i.repo}
          onClick={() => {
            fill(i.repo);
            go("discover");
          }}
        >
          {i.repo} · {i.count} potential bugs <small>{i.date}</small>
        </button>
      ))}
      <h2>Recent issues</h2>
      {!traces.length && <p>Issues you trace will appear here.</p>}
      {traces.map((i) => (
        <button
          key={i.repo + i.number}
          className="box between"
          onClick={() => help(i)}
        >
          {i.repo} #{i.number} · {i.title}
          <ChevronRight />
        </button>
      ))}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
