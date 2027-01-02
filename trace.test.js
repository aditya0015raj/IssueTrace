import test from "node:test";
import assert from "node:assert/strict";
import { investigate, parse, rank, windows } from "./src/trace.js";
import analyze, { groqModels } from "./src/analyze.js";
const url = "https://github.com/example/app/issues/23";
test("parse only GitHub issue links", () => {
  assert.deepEqual(parse(url + "#comment"), {
    repo: "example/app",
    number: "23",
  });
  for (const bad of [
    "https://github.com.fake/app/ui/issues/1",
    url.replace("issues", "pull"),
    "file:///tmp/a",
  ])
    assert.throws(() => parse(bad));
});
test("overlapping windows preserve line numbers", () => {
  const w = windows([
    {
      path: "a.js",
      code: Array.from({ length: 33 }, (_, i) => i + 1).join("\n"),
    },
  ]);
  assert.equal(w[1].start, 15);
  assert.equal(w[2].code, "29\n30\n31\n32\n33");
});
test("rare symbols rank first", () =>
  assert.equal(
    rank("activeIndex option", [
      { path: "a", code: "option" },
      { path: "b", code: "option activeIndex" },
    ])[0].path,
    "b",
  ));
test("issue to ranked excerpt", async (t) => {
  t.mock.method(globalThis, "fetch", async (u) =>
    Response.json(
      u.includes("/issues/")
        ? { title: "ListBox fails on Enter" }
        : u.includes("/commits/")
          ? { sha: "abc" }
          : u.includes("/trees/")
            ? {
                sha: "abc",
                tree: [
                  { type: "blob", path: "ListBox.tsx", size: 42, sha: "ref" },
                ],
              }
            : { content: btoa("handleEnter()") },
    ),
  );
  const r = await investigate(url, () => {});
  assert.equal(r.evidence[0].code, "handleEnter()");
  assert.equal(r.sha, "abc");
});
const report = {
  title: "a",
  body: "b",
  evidence: [{ path: "file.js", code: "handleEnter()" }],
};
for (const [provider, key, host] of [
  ["Groq", "gsk_fixture_only", "api.groq.com"],
  ["OpenAI", "sk-fixture-only", "api.openai.com"],
]) {
  test(
    provider + " routes only to selected provider and validates citations",
    async (t) => {
      let quote = "handleEnter()";
      const requests = t.mock.method(
        globalThis,
        "fetch",
        async (url, options) => {
          assert.equal(new URL(url).hostname, host);
          assert.equal(options.headers.Authorization, "Bearer " + key);
          assert.equal(options.redirect, "error");
          assert.ok(!options.body.includes(key));
          return Response.json({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    source: 0,
                    quote,
                    cause: "cause",
                    patch: "diff",
                    fix: "fix",
                    test: "test",
                  }),
                },
              },
            ],
          });
        },
      );
      assert.equal((await analyze(report, provider, key)).quote, quote);
      quote = "invented()";
      await assert.rejects(analyze(report, provider, key), /citation/);
      assert.equal(requests.mock.callCount(), 2);
    },
  );
}
test("no request for missing key, wrong provider or unknown destination", async (t) => {
  const requests = t.mock.method(globalThis, "fetch", () => {});
  for (const [name, key] of [
    ["Groq", ""],
    ["OpenAI", "gsk_fixture_only"],
    ["other", "sk-fixture-only"],
  ])
    await assert.rejects(analyze(report, name, key));
  assert.equal(requests.mock.callCount(), 0);
});
test("provider errors never echo raw response", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("sensitive details", { status: 401 }),
  );
  await assert.rejects(
    analyze(report, "Groq", "gsk_fixture_only"),
    (e) => e.message.includes("denied") && !e.message.includes("sensitive"),
  );
});
test("Groq refresh uses a fixed endpoint and filters inactive and non-chat models", async (t) => {
  const f = t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      data: [
        { id: "new-chat" },
        { id: "new-chat" },
        { id: "llama-guard" },
        { id: "whisper-large" },
        { id: "old", active: false },
        { id: "openai/gpt-oss-20b" },
      ],
    }),
  );
  await assert.rejects(groqModels("sk-invalid"));
  assert.deepEqual(await groqModels("gsk_fixture_only"), [
    "openai/gpt-oss-20b",
    "new-chat",
  ]);
  assert.equal(f.mock.callCount(), 1);
  const [url, opts] = f.mock.calls[0].arguments;
  assert.equal(url, "https://api.groq.com/openai/v1/models");
  assert.equal(opts.redirect, "error");
  assert.equal(opts.headers.Authorization, "Bearer gsk_fixture_only");
});
test("selected model receives only the requested output schema and flags truncated answers", async (t) => {
  const f = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ choices: [{ finish_reason: "length" }] }),
  );
  for (const mode of ["hints", "full"]) {
    await assert.rejects(
      analyze(report, "Groq", "gsk_fixture_only", mode, "openai/gpt-oss-20b"),
      /cut off/,
    );
    const req = JSON.parse(f.mock.calls.at(-1).arguments[1].body);
    assert.equal(req.model, "openai/gpt-oss-20b");
    const schema = req.response_format.json_schema;
    assert.equal(schema.strict, true);
    assert.equal(schema.schema.required.includes("patch"), mode === "full");
    assert.equal(schema.schema.required.includes("hints"), mode === "hints");
  }
});
