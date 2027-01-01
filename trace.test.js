import test from "node:test";
import assert from "node:assert/strict";
import { investigate, parse, rank, windows } from "./src/trace.js";
import analyze from "./api/analyze.js";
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
for (const [name, auth, quote, expected] of [
  ["verified quote", true, "handleEnter()", 200],
  ["invented quote", true, "other()", 422],
  ["missing password", false, "handleEnter()", 401],
]) {
  test(name, async (t) => {
    process.env.TRACE_PASSWORD = "test-only";
    process.env.GROQ_API_KEY = "mock";
    t.mock.method(globalThis, "fetch", async () =>
      Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({
                source: 0,
                quote,
                cause: "cause",
                fix: "fix",
                test: "test",
              }),
            },
          },
        ],
      }),
    );
    const res = {
      n: 200,
      setHeader() {},
      status(n) {
        this.n = n;
        return this;
      },
      json(x) {
        this.data = x;
      },
    };
    await analyze(
      {
        method: "POST",
        headers: { authorization: auth ? "Bearer test-only" : "" },
        body: {
          title: "a",
          body: "b",
          evidence: [{ path: "file.js", code: "handleEnter()" }],
        },
      },
      res,
    );
    assert.equal(res.n, expected);
  });
}
