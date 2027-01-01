export function repository(raw) {
  const clean = raw
    .trim()
    .replace(/^https:\/\/github\.com\//i, "")
    .replace(/\/$/, "")
    .replace(/\.git$/, "");
  if (!/^[\w-]{1,100}\/[\w.-]{1,120}$/.test(clean) || /\/\.{1,2}$/.test(clean))
    throw Error("Enter a GitHub repository like RocketChat/EmbeddedChat.");
  return clean;
}
export function difficulty(issue) {
  const tags = issue.labels.join(" ").toLowerCase(),
    text = issue.title + " " + issue.body;
  let score = 4,
    reason = "No difficulty label";
  if (/good first|beginner|easy|starter|newcomer/.test(tags)) {
    score = 2;
    reason = "Beginner label";
  } else if (/hard|complex|advanced|expert/.test(tags)) {
    score = 8;
    reason = "Advanced label";
  } else if (/medium|intermediate/.test(tags)) {
    score = 5;
    reason = "Intermediate label";
  } else if (
    /documentation|typo/.test(tags + " " + issue.title.toLowerCase())
  ) {
    score = 2;
    reason = "Documentation or typo";
  }
  if (/typo/i.test(issue.title) && score === 2) score = 1;
  if (
    /migration|concurren|race condition|architecture|refactor|performance/i.test(
      text,
    )
  ) {
    score += 2;
    reason += " · complex change";
  }
  if (
    new Set(text.match(/[\w-]+\.(?:[jt]sx?|py|go|java|rs|cpp)\b/g)).size >= 3
  ) {
    score++;
    reason += " · multiple files";
  }
  return { score: Math.min(10, score), reason };
}
export const skillsFor = (o) =>
  new Set(
    o.skills.map((s) =>
      s
        .toLowerCase()
        .replace(/^(node|react|vue|next|angular)\.?js$/, "$1")
        .replace(/^node$/, "node.js")
        .replace(/^next$/, "next.js")
        .replace(/^js$/, "javascript")
        .replace(/^ts$/, "typescript")
        .replace(/^python[ 3.0-9]*$/, "python"),
    ),
  );
export function recommend(orgs, selected, term) {
  return orgs
    .map((o) => ({
      ...o,
      matches: selected.filter((s) => skillsFor(o).has(s)),
    }))
    .filter(
      (o) =>
        (!selected.length || o.matches.length) &&
        [o.name, o.category, ...o.topics, ...o.skills]
          .join(" ")
          .toLowerCase()
          .includes(term.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        b.matches.length - a.matches.length ||
        b.years.length - a.years.length ||
        a.name.localeCompare(b.name),
    );
}
