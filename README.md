# IssueTrace

Turn a public GitHub bug report into a shortlist of source lines, a testable hypothesis and a regression test draft.

Try [EmbeddedChat issue #1657](https://github.com/RocketChat/EmbeddedChat/issues/1657) or open the built-in fictional listbox example. The example is hand-written and runs without credentials.

## Run in VS Code

Use Node.js 22.12+ and npm.

```sh
git clone https://github.com/aditya0015raj/IssueTrace.git
cd IssueTrace
npm ci
npm run dev
```

Open the local URL printed by Vite. After installing dependencies you can also press F5 in VS Code.

## Optional AI with your own key

Trace a real issue, click Generate analysis, choose Groq or OpenAI and paste a key from that provider. Each request uses the visitor's quota and may incur charges. The built-in example stays offline.

The browser sends the authorization header directly to the selected provider over HTTPS. The app clears the field on submission and does not persist credentials. Use a restricted, low-budget key on a trusted device. Browser extensions and compromised scripts could read entered keys. Do not share keys in issues or reports.

Deployment requires no API key, backend or environment variables. Run npm run build and serve dist with the headers in vercel.json.

## How it works

1. The browser reads a public issue and snapshots the default branch commit. It filters supported source files under 70 KB and ranks paths by query terms, including camel-case names and exact filename stems.
2. Up to nine blobs are fetched in groups of three. BM25-style scoring ranks overlapping 18-line windows with path boosts. The highest-ranked excerpt per file goes into a shortlist of up to four. Source links are pinned to the commit.
3. On request, the browser sends the issue and bounded excerpts to the selected provider. It rejects invalid source indices and quotes that do not match a supplied line after trimming. This verifies the citation only. A hypothesis can still be wrong.
4. Inspect the source, review the proposed test and download Markdown. IssueTrace never executes repository or model code. The last eight issue URLs and titles stay in browser storage until cleared.

## Evaluation

```sh
npm test
npm run benchmark
npm run build
```

The benchmark compares filename retrieval with path and content scoring over eight synthetic files and ten labeled queries. In the initial run top-1 improved from 7/10 to 8/10, top-3 from 7/10 to 10/10 and mean reciprocal rank from 0.70 to 0.90. This isolated scoring test bypasses path preselection. It does not measure production accuracy or generated test quality.

## Limits

GitHub's unauthenticated API quota applies per client. Large trees may be truncated. Generic reports may miss the relevant file during path filtering. Generated tests may require imports and fixture changes.
