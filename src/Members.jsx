import React, { useState, useEffect } from "react";
import { Bookmark, BookmarkCheck, Sparkles, Search, Check } from "lucide-react";
import { difficulty, recommend, repository, skillsFor } from "../lib/public";
import { api, Link, Status } from "./shared";
export function IssueCard({ issue, open, saved, toggle }) {
  const { score, reason } = difficulty(issue);
  const kept = saved.some(
    (i) => i.repo === issue.repo && i.number === issue.number,
  );
  return (
    <section className="box">
      <div className="between">
        <div className="meta">
          {issue.repo} · #{issue.number} ·{" "}
          {issue.assigned ? "Assigned" : "Unassigned"} · {issue.comments}{" "}
          comments
        </div>
        <button
          title={kept ? "Remove bookmark" : "Bookmark issue"}
          onClick={() => toggle(issue)}
        >
          {kept ? <BookmarkCheck /> : <Bookmark />}
        </button>
      </div>
      <h3>{issue.title}</h3>
      <div className="tags">
        <span className="tag accent">
          {score}/10 · {reason}
        </span>
        {issue.labels.slice(0, 4).map((l) => (
          <span key={l} className="tag">
            {l}
          </span>
        ))}
      </div>
      <div className="row">
        <button className="primary" onClick={() => open(issue)}>
          <Sparkles />
          AI suggestions
        </button>
        <Link
          href={"https://github.com/" + issue.repo + "/issues/" + issue.number}
        >
          Open issue
        </Link>
      </div>
    </section>
  );
}
export function Issues({ initial, open, saved, toggle }) {
  const [repo, set] = useState(initial),
    [range, level] = useState(5),
    [kind, type] = useState(""),
    [days, age] = useState(0),
    [unlinked, link] = useState(true),
    [unassigned, assign] = useState(true),
    [quiet, low] = useState(false),
    [data, result] = useState(null),
    [busy, status] = useState(""),
    [error, warn] = useState(""),
    [term, search] = useState("");
  async function find(page = 1) {
    try {
      warn("");
      const name = repository(repo);
      status("Checking open issues");
      const params = { repo: name, kind, days, unlinked, unassigned };
      const r = await api("issues", { ...params, page });
      result({
        ...params,
        ...r,
        page,
        items: [
          ...(page > 1 ? data.items : []),
          ...r.items.map((i) => ({ ...i, repo: name })),
        ],
      });
    } catch (e) {
      warn(e.message);
    } finally {
      status("");
    }
  }
  const filtered = (data?.items || [])
    .filter(
      (i) =>
        difficulty(i).score <= range &&
        (!quiet || i.comments <= 2) &&
        [i.title, i.body, ...i.labels]
          .join(" ")
          .toLowerCase()
          .includes(term.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        difficulty(a).score - difficulty(b).score || a.comments - b.comments,
    );
  return (
    <div className="stack">
      <div className="toolIntro saturn">
        <h1>
          Find <em>issues</em>
        </h1>
        <p>
          Choose a project and start with a change you feel comfortable making.
        </p>
      </div>
      <form
        className="box stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) find();
        }}
        onChange={(e) => {
          if (e.target.name === "server") result(null);
        }}
      >
        <div className="modelRow">
          <label>
            Public GitHub repository
            <input
              required
              name="server"
              placeholder="GitHub URL or owner/repo"
              value={repo}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <button type="submit" className="primary" disabled={!!busy}>
            <Search />
            Find issues
          </button>
        </div>
        <div className="fields">
          <label>
            Issue label
            <select
              name="server"
              value={kind}
              onChange={(e) => type(e.target.value)}
            >
              <option value="">Any label</option>
              {["good first issue", "bug", "enhancement", "documentation"].map(
                (x) => (
                  <option key={x}>{x}</option>
                ),
              )}
            </select>
          </label>
          <label>
            Opened
            <select
              name="server"
              value={days}
              onChange={(e) => age(+e.target.value)}
            >
              <option value="0">Any time</option>
              {[7, 30, 90].map((x) => (
                <option key={x} value={x}>
                  Last {x} days
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Maximum difficulty · {range}/10 ·{" "}
          {range <= 3 ? "Beginner" : range <= 6 ? "Intermediate" : "Advanced"}
          <input
            type="range"
            min="1"
            max="10"
            value={range}
            onChange={(e) => level(+e.target.value)}
          />
        </label>
        <div className="checks">
          {[
            [unlinked, link, "No linked PR"],
            [unassigned, assign, "Unassigned"],
            [quiet, low, "At most 2 comments"],
          ].map(([v, act, t], i) => (
            <label key={t}>
              <input
                type="checkbox"
                name={i < 2 ? "server" : "local"}
                checked={v}
                onChange={(e) => act(e.target.checked)}
              />
              {t}
            </label>
          ))}
        </div>
        <p className="hint">
          A PR is a proposed code change. GitHub checks closing links only. Read
          the comments for other claims. Difficulty is estimated from labels and
          issue text.
        </p>
        <button className="primary" disabled={!!busy}>
          <Search />
          Apply filters
        </button>
      </form>
      <Status error={error} busy={busy} />
      {data && (
        <>
          <div className="between">
            <h2>{filtered.length} matches</h2>
            <small>
              {data.items.length} of {data.total} issues loaded{" "}
              {data.partial ? "· partial results" : ""}
            </small>
          </div>
          <input
            placeholder="Filter loaded issues by topic or language"
            aria-label="Filter issues"
            value={term}
            onChange={(e) => search(e.target.value)}
          />
          {filtered.length === 0 && (
            <p>Try raising the difficulty or widening the filters.</p>
          )}
          {filtered.map((i) => (
            <IssueCard key={i.number} issue={i} {...{ open, saved, toggle }} />
          ))}
          {data.items.length < data.total && data.page < 20 && (
            <button
              disabled={!!busy}
              className="secondary"
              onClick={() => find(data.page + 1)}
            >
              Load more issues
            </button>
          )}
        </>
      )}
    </div>
  );
}
const common = [
  "python",
  "javascript",
  "typescript",
  "react",
  "node.js",
  "java",
  "c++",
  "go",
  "rust",
  "machine learning",
  "kotlin",
  "docker",
];
export function Orgs({ find }) {
  const [data, set] = useState(null),
    [error, warn] = useState(""),
    [chosen, choose] = useState([]),
    [term, search] = useState(""),
    [limit, more] = useState(8);
  useEffect(() => {
    api("organizations")
      .then((x) => set(x.orgs))
      .catch((e) => warn(e.message));
  }, []);
  if (!data)
    return (
      <Status busy={!error && "Loading organization history"} error={error} />
    );
  const skills = [...new Set(data.flatMap((o) => [...skillsFor(o)]))].sort();
  const matches = recommend(data, chosen, term);
  function toggle(s) {
    choose(chosen.includes(s) ? chosen.filter((x) => x !== s) : [...chosen, s]);
    more(8);
  }
  return (
    <div className="stack">
      <div className="toolIntro neptune">
        <h1>
          GSoC <em>explorer</em>
        </h1>
        <p>
          Google Summer of Code pairs new contributors with open-source mentors.
          Pick your skills to find communities to explore.
        </p>
      </div>
      <div className="box stack">
        <h3>What do you know?</h3>
        <div className="tags">
          {[
            ...new Set([
              ...common.filter((s) => skills.includes(s)),
              ...chosen,
            ]),
          ].map((s) => (
            <button
              className="skill"
              key={s}
              aria-pressed={chosen.includes(s)}
              onClick={() => toggle(s)}
            >
              {chosen.includes(s) && <Check />}
              {s}
            </button>
          ))}
        </div>
        <div className="fields">
          <select
            aria-label="All skills"
            value=""
            onChange={(e) => {
              if (e.target.value) toggle(e.target.value);
            }}
          >
            <option value="">More skills…</option>
            {skills
              .filter((s) => !chosen.includes(s))
              .map((s) => (
                <option key={s}>{s}</option>
              ))}
          </select>
          <input
            placeholder="Organization or topic"
            aria-label="Organization or topic"
            value={term}
            onChange={(e) => {
              search(e.target.value);
              more(8);
            }}
          />
        </div>
        <p className="hint">
          Ranked by matching skills, then years recorded. Includes {data.length}{" "}
          organizations from 2026. Participation in 2027 is unconfirmed.
        </p>
        <details>
          <summary>Where the history comes from</summary>
          <p>
            We matched normalized organization names across 2016–2026. Name
            changes can leave gaps. Years before 2016 aren’t counted.
          </p>
          <Link href="https://summerofcode.withgoogle.com/programs/2026/organizations">
            Google archives · 2022–2026
          </Link>
          <Link href="https://www.gsocorganizations.dev/">
            GSoC Organizations · 2016–2021
          </Link>
        </details>
      </div>
      <div className="between">
        <h2>{matches.length} organizations</h2>
        <button
          onClick={() => {
            choose([]);
            search("");
            more(8);
          }}
        >
          Clear filters
        </button>
      </div>
      {!matches.length && <p>Remove a filter or try another skill.</p>}
      <div className="duo">
        {matches.slice(0, limit).map((o) => {
          const repo = o.source?.match(
            /^https:\/\/github.com\/([\w.-]+\/[\w.-]+)(?:\/|$)/,
          )?.[1];
          return (
            <div className="box org" key={o.slug}>
              <div className="meta">{o.category}</div>
              <h2>{o.name}</h2>
              <p>{o.topics.join(" · ")}</p>
              <div className="tags">
                {[
                  ...new Set([
                    ...o.matches,
                    ...[...skillsFor(o)].filter((s) => !o.matches.includes(s)),
                  ]),
                ].map((s) => (
                  <span
                    className={"tag " + (o.matches.includes(s) ? "accent" : "")}
                    key={s}
                  >
                    {s}
                  </span>
                ))}
              </div>
              <strong>
                {o.years.length} {o.years.length === 1 ? "year" : "years"}{" "}
                recorded · {o.matches.length} skills matched
              </strong>
              <div className="years">{o.years.join(" · ")}</div>
              <details>
                <summary>How to get started</summary>
                <p>
                  Read the contribution guide and AI policy first. Pick a small
                  issue, reproduce it locally, then ask the community before
                  starting a large change.
                </p>
                <Link href={o.guide}>Contributor guide</Link>
                <Link href={o.policy}>AI policy</Link>
                <Link href={o.ideas}>Project ideas</Link>
                <Link href={o.source}>Source code</Link>
                <Link href={o.site}>Website</Link>
              </details>
              <div className="row">
                {repo && (
                  <button className="secondary" onClick={() => find(repo)}>
                    Find issues
                  </button>
                )}
                <Link
                  href={
                    "https://summerofcode.withgoogle.com/programs/2026/organizations/" +
                    o.slug
                  }
                >
                  GSoC profile
                </Link>
              </div>
            </div>
          );
        })}
      </div>
      {limit < matches.length && (
        <button className="secondary" onClick={() => more(limit + 8)}>
          Show more
        </button>
      )}
    </div>
  );
}
