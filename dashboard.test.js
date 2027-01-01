import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inspectLinks, strings, compareLocales } from "./src/scan.js";
import { inspectAssets } from "./lib/archive.js";
import { repository, difficulty, recommend } from "./lib/public.js";
import auth from "./api/auth.js";
import analyze from "./src/analyze.js";

test("accepts repository slugs and exact GitHub URLs only", () => {
  assert.equal(repository("https://github.com/owner/app.git"), "owner/app");
  for (const value of [
    "owner/..",
    "owner/app?x=a",
    "https://other.example/user/app",
    "owner/app/path",
  ])
    assert.throws(() => repository(value));
});
test("detects broken relative links but respects sibling files and code blocks", () => {
  const paths = new Set(["docs/Usage/auth.md"]);
  const body = [
    "[ok](../docs/Usage/auth.md)",
    "[wrong](../docs/auth.md)",
    "~~~",
    "[code](example.md)",
    "~~~",
  ].join("\n");
  assert.deepEqual(
    inspectLinks("react/README.md", body, paths).map((x) => x.line),
    [2],
  );
});
test("checks relative asset references and skips external URLs", () => {
  const lines = [
    'import "./found.css"',
    'import logo from "../missing.svg"',
    '<img src="https://cdn.example.org/logo.svg">',
  ].join("\n");
  assert.deepEqual(
    inspectAssets("src/nav.jsx", lines, new Set(["src/found.css"])).map(
      (i) => i.line,
    ),
    [2],
  );
});
test("missing locales are not fabricated and missing placeholders are identified", () => {
  const result = compareLocales(
    new Map([
      ["i18n/en.json", strings({ app: { hello: "Hi {name}" } })],
      ["i18n/fr.json", strings({ app: { hello: "Bonjour" } })],
    ]),
  );
  assert.equal(result.length, 1);
  assert.equal(result[0].path, "i18n/fr.json");
});
test("difficulty stays in range and respects labels", () => {
  const issue = { title: "Fix copy", body: "", labels: ["good first issue"] };
  assert.equal(difficulty(issue).score, 2);
  assert.equal(
    difficulty({ ...issue, title: "Concurrency migration", labels: ["hard"] })
      .score,
    10,
  );
});
test("organization matches preserve non-consecutive years and aliases", () => {
  const data = JSON.parse(readFileSync("lib/organizations.json"));
  assert.equal(data.length, 183);
  const result = recommend(data, ["node.js", "typescript"], "rocket.chat");
  assert.equal(result[0].matches.length, 2);
  assert.equal(result[0].years.length, 10);
  assert.ok(data.some((d) => d.years.at(-1) - d.years[0] + 1 > d.years.length));
});
async function call(
  action,
  cookie = "",
  params = {},
  origin = "https://issue-trace.vercel.app",
) {
  const res = {
    code: 200,
    setHeader(k, v) {
      this[k] = v;
    },
    status(n) {
      this.code = n;
      return this;
    },
    json(data) {
      this.data = data;
    },
  };
  await auth(
    {
      method: "POST",
      body: { action, ...params },
      headers: { cookie, origin, "x-issuetrace": "1" },
    },
    res,
  );
  return res;
}
test("no member data without login or from other origins", async () => {
  assert.equal((await call("organizations")).code, 401);
  assert.equal((await call("issues")).code, 401);
  assert.equal(
    (await call("start", "", {}, "https://other.example")).code,
    403,
  );
});
test("device flow keeps GitHub credentials out of JavaScript and requests no scopes", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url.endsWith("/device/code")) {
      assert.equal(options.body.has("scope"), false);
      return Response.json({
        device_code: "fixture-device",
        user_code: "TEST",
        expires_in: 120,
        interval: 5,
      });
    }
    if (url.endsWith("access_token"))
      return Response.json({ access_token: "fixture-session", scope: "" });
    if (url.endsWith("/user")) return Response.json({ login: "example" });
    throw Error("unexpected URL");
  });
  const start = await call("start");
  assert.equal(start.data.code, "TEST");
  assert.ok(!JSON.stringify(start.data).includes("fixture-device"));
  assert.match(start["Set-Cookie"], /HttpOnly; SameSite=Strict; Secure/);
  const login = await call("poll", start["Set-Cookie"].split(";")[0]);
  assert.deepEqual(login.data, { user: "example" });
  assert.ok(login["Set-Cookie"][1].includes("fixture-session"));
  assert.ok((await call("logout"))["Set-Cookie"][1].endsWith("Max-Age=0"));
});
test("GitHub search restricts PR links and assignees on public issues", async (t) => {
  let q;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.endsWith("/user")) return Response.json({ login: "example" });
    q = new URL(url).searchParams.get("q");
    return Response.json({ total_count: 0, items: [] });
  });
  await call("issues", "__Host-session=fixture", {
    repo: "org/app",
    unlinked: true,
    unassigned: true,
  });
  assert.equal(
    q,
    "repo:org/app is:issue is:open is:public -linked:pr no:assignee",
  );
});
test("hint mode returns exactly three hints and omits patch and test", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              quote: "line",
              source: 0,
              hints: ["a", "b", "c"],
              patch: "hidden",
              test: "hidden",
            }),
          },
        },
      ],
    }),
  );
  const r = await analyze(
    {
      title: "Bug",
      body: "example",
      evidence: [{ code: "line", path: "file" }],
    },
    "Groq",
    "gsk_fixture_only",
    "hints",
  );
  assert.equal(r.hints.length, 3);
  assert.equal(r.patch, undefined);
  assert.equal(r.test, undefined);
});
