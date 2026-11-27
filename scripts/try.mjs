#!/usr/bin/env node
// See ContentIndexer's output without an agent.
//
//   npm run try                       prints the slides of the bundled bug report (public sample, no account)
//   npm run try -- https://youtu.be/… indexes your own YouTube video and prints its slides
//                                     (needs CONTENTINDEXER_API_KEY, from the dashboard's API keys)

const WEB = 'https://contentindexer.com'
const API = process.env.CONTENTINDEXER_API_URL || 'https://api.contentindexer.com'
const url = process.argv[2]

async function sample() {
  const res = await fetch(`${WEB}/sample/bug-report/slides.md`)
  if (!res.ok) throw new Error(`Couldn't fetch the sample (HTTP ${res.status}).`)
  const md = (await res.text()).replace(/\]\(slides\//g, `](${WEB}/sample/bug-report/slides/`)
  console.log(md)
  console.error('\nThat is what your agent reads. Try your own video: npm run try -- https://youtu.be/<id>')
}

async function api(path, init = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.CONTENTINDEXER_API_KEY}`, 'content-type': 'application/json', ...init.headers },
  })
  return res
}

async function problem(res) {
  const body = await res.json().catch(() => ({}))
  return body.detail || body.title || body.message || `HTTP ${res.status}`
}

async function own(videoUrl) {
  if (!process.env.CONTENTINDEXER_API_KEY) {
    console.error(
      'To index your own video, set CONTENTINDEXER_API_KEY first.\n' +
        'Sign up free (no card, $5 credit) at https://www.contentindexer.com/?signup=1, then Dashboard → API keys.\n' +
        'Or skip the key: ask Claude Code or Cursor in this repo, they sign in over MCP.',
    )
    process.exit(1)
  }
  const created = await api('/v1/jobs', {
    method: 'POST',
    body: JSON.stringify({ youtube_url: videoUrl, content_url: videoUrl, detectors: ['screen_slides', 'transcription'] }),
  })
  if (!created.ok) throw new Error(await problem(created))
  const job = await created.json()
  const id = job.jobId || job.id || job.job_id
  console.error(`Job ${id} started. Waiting for it to finish (usually a minute or two)…`)

  for (;;) {
    await new Promise((r) => setTimeout(r, 10_000))
    const res = await api(`/v1/jobs/${id}`)
    if (!res.ok) throw new Error(await problem(res))
    const j = await res.json()
    const status = String(j.status || j.job?.status || '').toLowerCase()
    if (status === 'failed') throw new Error(j.metadata?.error_message || j.metadata?.error || 'The job failed.')
    if (status !== 'completed' && status !== 'succeeded') {
      process.stderr.write('.')
      continue
    }
    const md = await api(`/v1/jobs/${id}/slides/markdown`, { headers: { accept: 'text/markdown' } })
    if (md.ok) {
      console.log(await md.text())
      return
    }
    process.stderr.write('.')
  }
}

try {
  await (url ? own(url) : sample())
} catch (err) {
  console.error(`\n${err.message}`)
  process.exit(1)
}
