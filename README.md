# IssueTrace

[Open the dashboard](https://issue-trace.vercel.app) · [Try a public repository](https://github.com/RocketChat/EmbeddedChat)

A workspace for new open-source contributors. Find a reproducible problem, check for existing work and decide how much help you need.

## Start here

1. **Discover bugs** works without an account. Enter a public GitHub URL or owner/repo. Check the file links and reproduction steps before filing an issue. The first 100 recently updated issue and PR records supply a small duplicate check. Use the full search link too.
2. **Sign in with GitHub** using a one-time device code. Approve only a code requested on the IssueTrace tab you control. Return to that tab to finish.
3. **Find issues** filters open public issues by label, age, assignment and closing PR links. The 1–10 difficulty slider sets a maximum. Scores come from labels, title, file mentions and change complexity. Read the discussion before claiming an issue. Unlinked work is invisible to the closing-link filter.
4. **Issue coach** accepts a GitHub issue or selected finding. Inspect the source, then choose three progressive hints or a proposed solution with a patch and regression test. Review the project's AI policy. Use Chat to discuss the answer. After a full solution, open Test fix to edit two standalone JavaScript snippets and a shared boolean expression. Run check compares them in separate QuickJS contexts in a disposable browser worker. A fail followed by a pass applies only to the example. Verify the actual patch in the repository. Discuss results prepares a message for review before sending.
5. **GSoC explorer** ranks 183 organizations from 2026 by matching skills, then recorded years. View the exact years, topics, ideas, guides and available AI policies. Prior participation does not confirm 2027 participation.

## Run locally

Use Node.js 22.12 or 24 and npm. Install with npm ci and start with npm run dev or F5 in VS Code. Use http://localhost:5173 for local login. To run your own deployment, register your own GitHub OAuth app with device flow enabled and set GITHUB_CLIENT_ID in your process environment. Update the production origin allowlist in api/auth.js for a custom domain. Vercel hosts the Vite client and two Node functions. No owner AI keys are required.

~~~sh
npm ci
npm test
npm run benchmark
npm run build
npm run dev
~~~

## Implementation and limits

- The guest scanner streams a commit-pinned public tarball. It inventories the repository, checks Markdown destinations, relative frontend asset references and JSON locale placeholders, and separately checks test/CI workflow failures on that commit. It never runs or extracts remote code. It cannot detect arbitrary logic bugs. Generated assets and intentional translation differences can produce false positives.
- Archive limits are 40 MB compressed, 180 MB expanded, 65,000 entries, 48 MB of retained text and 1.5 MB per checked file. Reports show at most 100 findings. If the archive fails, a limited tree scan checks up to 300 documents and locale files. GitHub rate limits, truncated trees and omitted files affect coverage.
- GitHub device authorization requests no extra OAuth scopes. Secure HTTP-only cookies hold pending device state and a session token for up to eight hours. Signing out clears cookies. Revoke authorization under GitHub Settings → Applications. Scan history is browser-local. Bookmarks and issue history are stored locally per GitHub username. Use a trusted browser.
- The issue retriever scores paths, downloads up to nine blobs and reranks overlapping 18-line windows with BM25-style term weights and filename boosts. Source links are pinned to the retrieved commit. When source retrieval fails on a selected issue, the report-only fallback is labeled.
- A fresh member check precedes each AI request. The visitor's key goes directly from their browser to Groq or OpenAI. Their provider may charge them. Use a restricted key on a trusted device. Refresh models sends only the key directly to Groq to list active models. The key stays in the input for retries and clears on success or provider change. You can opt in to reuse the key for follow-ups in the current workspace. Clear chat & key removes the conversation and key. Neither is persisted by IssueTrace. Follow-ups include the last four exchanges. Remove secrets from logs before sending. The model receives bounded public excerpts. The client verifies the quoted line against the provided text. This does not establish correctness.
- The synthetic scoring benchmark compares path and path-plus-content ranking over eight files and ten queries. It excludes path preselection and does not measure production accuracy or generated patch quality.

## Data sources

The index uses the [Google Summer of Code directory](https://summerofcode.withgoogle.com/programs/2026/organizations) for 2022–2026 and [GSoC Organizations](https://www.gsocorganizations.dev/) for earlier records back to 2016. Matching normalized names may miss renamed organizations. Run python scripts/organizations.py to refresh the snapshot. See [GitHub search syntax](https://docs.github.com/en/search-github/searching-on-github/searching-issues-and-pull-requests) and [GitHub device flow](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps).

## Visual design

The build renders an inclined spiral galaxy from 400,000 projected stars, procedural dust and a luminous core. The scanner adds a live canvas layer for parallax and orbital motion. Pause it from the corner of the scene or enable reduced motion in your operating system. The three check illustrations are parametric point clouds. The planets use sphere lighting and a projected ring plane.

Use npm run dev or npm run build to generate the WebP assets locally. Run node scripts/sky.mjs after changing the renderer.
