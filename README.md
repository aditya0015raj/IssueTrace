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

## Enable generation

Copy .env.example to .env.local for development. In Vercel set the same variables in Project Settings → Environment Variables and redeploy.

| Variable       | Purpose                                                    |
| -------------- | ---------------------------------------------------------- |
| GROQ_API_KEY   | Groq chat completions, default llama-3.3-70b-versatile     |
| OPENAI_API_KEY | Alternative OpenAI provider, default gpt-4.1-mini          |
| TRACE_PASSWORD | Long random ASCII password you choose to unlock generation |
| AI_MODEL       | Optional override for a model supporting JSON mode         |

Set one provider key and TRACE*PASSWORD. Groq takes precedence. Never put keys in VITE* variables or enter a provider key in the app. Only the workspace password goes in the generation dialog.

## How it works

1. The browser reads a public issue and snapshots the default branch commit. It filters supported source files under 70 KB and ranks paths by query terms, including camel-case names and exact filename stems.
2. Up to nine blobs are fetched in groups of three. BM25-style scoring ranks overlapping 18-line windows with path boosts. The highest-ranked excerpt per file goes into a shortlist of up to four. Source links are pinned to the commit.
3. On request, a Node function sends the issue and bounded excerpts to the selected provider. It rejects invalid source indices and quotes that do not match a supplied line after trimming. This verifies the citation only. A hypothesis can still be wrong.
4. Inspect the source, review the proposed test and download Markdown. IssueTrace never executes repository or model code. The last eight issue URLs and titles stay in browser storage until cleared.

## Evaluation

```sh
npm test
npm run benchmark
npm run build
```

The benchmark compares filename retrieval with path and content scoring over eight synthetic files and ten labeled queries. In the initial run top-1 improved from 7/10 to 8/10, top-3 from 7/10 to 10/10 and mean reciprocal rank from 0.70 to 0.90. This isolated scoring test bypasses path preselection. It does not measure production accuracy or generated test quality.

## Limits

GitHub's unauthenticated API quota applies per client. Large trees may be truncated. Generic reports may miss the relevant file during path filtering. Generated tests may require imports and fixture changes. The generation endpoint has a shared password and a per-instance throttle. Use provider spending limits and a durable rate limiter before opening generation to a wider audience.
