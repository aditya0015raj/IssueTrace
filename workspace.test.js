import test from "node:test";
import assert from "node:assert/strict";
import { compare } from "./src/compare.js";
import { followUp } from "./src/analyze.js";

test("same check runs in separate contexts without browser APIs", async () => {
  assert.deepEqual(
    await compare({
      before: "globalThis.flag=true; const x=0",
      after: "const x=1",
      check:
        "x===1 && typeof flag==='undefined' && typeof document==='undefined' && typeof fetch==='undefined' && typeof postMessage==='undefined'",
    }),
    { before: "Fail", after: "Pass" },
  );
});
test("errors and non-booleans do not count as reproduced failures", async () => {
  const r = await compare({
    before: 'throw Error("missing")',
    after: "const n=3",
    check: "n",
  });
  assert.match(r.before, /Error: missing/);
  assert.match(r.after, /true or false/);
});
test("infinite loop is interrupted and second snippet still runs", async () => {
  const r = await compare({
    before: "while(true){}",
    after: "",
    check: "true",
  });
  assert.match(r.before, /Error/);
  assert.equal(r.after, "Pass");
});
const input = {
  provider: "Groq",
  key: "gsk_fixture_only",
  model: "openai/gpt-oss-20b",
  visible: 1,
  report: {
    title: "Test",
    body: "Report",
    analysis: { source: 0, hints: ["shown", "hidden2", "hidden3"] },
    evidence: [{ code: "example" }],
  },
  history: Array.from({ length: 10 }, (_, i) => ({
    role: i % 2 ? "assistant" : "user",
    content: "talk" + i,
  })),
  question: "Why?",
  signal: new AbortController().signal,
};
test("chat bounds history, protects unrevealed hints and omits key from body", async (t) => {
  const f = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ choices: [{ message: { content: "reply" } }] }),
  );
  assert.equal(await followUp(input), "reply");
  const [url, opts] = f.mock.calls[0].arguments;
  assert.equal(new URL(url).host, "api.groq.com");
  assert.doesNotMatch(opts.body, /hidden2|hidden3|talk0|gsk_fixture/);
  assert.match(opts.body, /shown/);
  assert.equal(JSON.parse(opts.body).messages.length, 11);
  await assert.rejects(followUp({ ...input, prepare: true }), /full solution/);
  assert.equal(f.mock.callCount(), 1);
});
test("AI examples require both implementations and a check", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ choices: [{ message: { content: '{"before":"x"}' } }] }),
  );
  await assert.rejects(
    followUp({
      ...input,
      prepare: true,
      report: { ...input.report, analysis: { source: 0, patch: "diff" } },
    }),
    /standalone/,
  );
});
