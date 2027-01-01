import { rank, windows } from "./src/trace.js";
// Small deterministic smoke benchmark. Expected files are labeled by hand.
const corpus = [
  ["ListBox.tsx", 'if (key === "Enter") select(options[index])'],
  ["DraftStore.ts", "saveDraft(roomId, text)"],
  ["ThreadPanel.tsx", "renderReplies(messages)"],
  ["FormatToolbar.tsx", "restoreSelection(start, end)"],
  ["Avatar.tsx", "return image || initials"],
  ["Attachment.tsx", "cancelUpload(file)"],
  ["EmojiPicker.tsx", "filterEmoji(query)"],
  ["Message.tsx", "renderText(message)"],
].map(([path, code]) => ({ path, code }));
const cases = [
  ["Enter selects missing options", 0],
  ["Draft is lost on room change", 1],
  ["Thread replies show stale messages", 2],
  ["Toolbar selection resets", 3],
  ["Avatar image missing", 4],
  ["Cancel upload leaves attachment", 5],
  ["Emoji filter ignores query", 6],
  ["Wrong text in message", 7],
  ["Text disappears in composer", 1],
  ["Picker selects incorrect option", 0],
];
const docs = windows(corpus);
for (const kind of ["path", "path + content"]) {
  const ranks = cases.map(([q, i]) => {
    const result = rank(
      q,
      kind === "path" ? docs.map(({ path }) => ({ path })) : docs,
    ).filter((f) => f.score > 0);
    return result.findIndex((x) => x.path === corpus[i].path) + 1;
  });
  const mean = (fn) =>
    ranks.reduce((sum, r) => sum + (r ? Number(fn(r)) : 0), 0) / ranks.length;
  console.log(kind, {
    top1: mean((r) => r === 1),
    top3: mean((r) => r <= 3),
    MRR: mean((r) => 1 / r),
  });
}
