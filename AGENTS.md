# Notes for coding agents

This is a small Vite + React app (`npm run dev`). Its backend is pretend: `src/utils/api.js` runs in the browser.

## The bug report

The bug was filed as a screen recording: `recording/bug-report.mp4` (46 seconds). You can't watch video, so read it
through the ContentIndexer MCP server (`contentindexer`, configured in `.mcp.json` and `.cursor/mcp.json`).

This recording is already indexed as the public ContentIndexer job **`sample`**: free, no upload needed.

- `get_slides_markdown` with `job_id: "sample"`: each screen in order, its time range, an image URL and what was said.
- `get_job_slides` with `job_id: "sample"`: the same as JSON. Open the image URLs to see the screens.

For any other recording, the person uploads it at https://www.contentindexer.com/dashboard and you find it with
`list_jobs`. YouTube links can go straight to `submit_job`.

If the MCP server isn't connected, `npm run try` prints the same slides.md.
