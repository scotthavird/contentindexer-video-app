# Fix a bug from a screen recording

A tiny video app with one real bug. The bug report is a 46-second screen recording
([`recording/bug-report.mp4`](recording/bug-report.mp4)), not a list of steps. Your coding agent can't watch video, so
[ContentIndexer](https://www.contentindexer.com/?utm_source=github&utm_medium=readme&utm_campaign=video-app-demo) turns it
into one image per screen plus what was said, over MCP, and the agent fixes the bug from that.

**Free, no card, no API key, no env file.** Signing in to the MCP server with Google or GitHub creates your account
with $5 of credit. Reading this recording costs nothing: it's already indexed as the public job `sample`.

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/scotthavird/contentindexer-video-app)
[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/scotthavird/contentindexer-video-app)
[![Add ContentIndexer to Cursor](https://cursor.com/deeplink/mcp-install-dark.svg)](https://cursor.com/install-mcp?name=contentindexer&config=eyJ1cmwiOiJodHRwczovL21jcC5jb250ZW50aW5kZXhlci5jb20vbWNwIn0=)

Or click **Use this template** at the top of this page to get your own copy.

| Before: the hint promises any link works | After: only YouTube links, everything else to My uploads |
|---|---|
| ![The New video dialog before the fix](docs/before.png) | ![The New video dialog after the fix](docs/after.png) |

## Try it in 2 minutes

**1. Clone and run the app**

```sh
git clone https://github.com/scotthavird/contentindexer-video-app && cd contentindexer-video-app
npm i && npm run dev
```

Open http://localhost:5173 and click **New video**. The hint says direct video links work. They don't: paste
`https://example.com/clip.mp4`, start it, and watch the job fail after the credit is taken.

**2. Connect ContentIndexer** (the repo already has `.mcp.json` and `.cursor/mcp.json`)

- **Claude Code:** run `claude` in this folder and approve the `contentindexer` server, then `/mcp` → contentindexer →
  **Authenticate**. Outside this repo, add it with
  `claude mcp add --transport http contentindexer https://mcp.contentindexer.com/mcp`.
- **Cursor:** open the folder, then **Cursor Settings → Tools & MCP**, switch `contentindexer` on and click
  **Authenticate** (or use the **Add to Cursor** button above).

Either way your browser opens a Google or GitHub sign-in. That's the whole setup.

**3. Paste this prompt**

```text
Get the slides for this recording and fix the bug it shows.
```

The agent calls `get_slides_markdown` for job `sample` (the repo's `AGENTS.md` tells it where the recording lives),
reads the seven screens and the narration, finds `src/components/modals/NewJobModal.jsx` and fixes it. Compare its fix
with ours on the [`solution` branch](https://github.com/scotthavird/contentindexer-video-app/compare/main...solution).

## Just want to see the output?

```sh
npm run try                               # prints the slides.md your agent reads, no account needed
npm run try -- https://youtu.be/<id>      # your own YouTube video (needs CONTENTINDEXER_API_KEY)
```

For your own video, sign up at [contentindexer.com](https://www.contentindexer.com/?signup=1&utm_source=github&utm_medium=readme&utm_campaign=video-app-demo)
and create a key under **Dashboard → API keys**. With an agent you don't need a key: MCP signs you in.

## Your own recordings

Upload a `.mov`, `.mp4` or Loom download in the [dashboard](https://www.contentindexer.com/dashboard?utm_source=github&utm_medium=readme&utm_campaign=video-app-demo)
(**New video → My uploads**, Slides and transcript), then ask:
`Get the slides for my latest ContentIndexer job and fix the bug it shows.` YouTube links the agent can submit itself.
The full guide, with screenshots: [Claude Code and Cursor setup](https://www.contentindexer.com/docs/coding-agents?utm_source=github&utm_medium=readme&utm_campaign=video-app-demo).

## Troubleshooting

- **"Needs authentication" again.** The sign-in expired or the connection was removed. Claude Code: `/mcp` →
  contentindexer → Authenticate. Cursor: toggle the server off and on in MCP settings and click Authenticate.
- **Cursor stays "Needs authentication" after the browser says you're signed in.** Cursor receives the sign-in on
  `localhost:8787`; stop anything else on that port and try again.
- **Out of credit.** Jobs are refused before anything runs. Ask the agent to buy credits: it makes a Stripe link with
  `create_checkout`. The `sample` job never uses credit.
- **"Only YouTube links can be submitted".** The pipeline reads YouTube links and files from My uploads only (yes, that's
  this repo's bug, fixed in the real product). Upload anything else in the dashboard and ask for your latest job.
- **The agent can't find the recording.** Tell it: `Use ContentIndexer job id "sample"`.

## What's in here

- `src/components/modals/NewJobModal.jsx`: the dialog with the bug, as it shipped in ContentIndexer.
- `src/utils/api.js`: a pretend backend that runs in the browser, so there's no server to start.
- `recording/bug-report.mp4`: the bug report. Its slides: [slides.md](https://www.contentindexer.com/sample/bug-report/slides.md).
- `.mcp.json`, `.cursor/mcp.json`: the ContentIndexer MCP server for Claude Code and Cursor.
- `scripts/try.mjs`: `npm run try`.

MIT licensed.
