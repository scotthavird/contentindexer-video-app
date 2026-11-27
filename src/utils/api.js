// A pretend backend that runs in the browser, so the demo needs no server and no account.
// It behaves like the real pipeline did when the bug was filed: the credit is taken when the
// job is created, and the chunking step can only read YouTube links and files from My uploads.

const DETECTORS = [
  { name: 'screen_slides', display_name: 'Screen Slides', price_per_second: 0.002, is_available: true },
  { name: 'transcription', display_name: 'Transcription', price_per_second: 0.0011, is_available: true },
  { name: 'face_detection', display_name: 'Face Detection', price_per_second: 0.001, is_available: true },
  { name: 'shot_detection', display_name: 'Shot Detection', price_per_second: 0.001, is_available: true },
  { name: 'object_detection', display_name: 'Object Detection', price_per_second: 0.0015, is_available: true },
]

const PRESETS = [
  { name: 'video_editor', detector_ids: ['face_detection', 'shot_detection', 'transcription'] },
]

// Links of unknown length are charged for three minutes up front, as the real app did.
const UNKNOWN_DURATION_SECONDS = 174

const state = {
  balance: 5,
  jobs: [],
  uploads: [],
}

const listeners = new Set()
export function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
function emit() {
  listeners.forEach((fn) => fn())
}

export function getState() {
  return state
}

export function addUpload(file) {
  const item = {
    id: `upload_${Date.now()}`,
    file_name: file.name,
    content_url: `uploads://${encodeURIComponent(file.name)}`,
    metadata: { duration: file.duration || 46 },
  }
  state.uploads = [item, ...state.uploads]
  emit()
  return item
}

function pipelineCanRead(contentUrl) {
  if (contentUrl.startsWith('uploads://')) return true
  try {
    const host = new URL(contentUrl).hostname.toLowerCase().replace(/^www\./, '')
    return host === 'youtu.be' || host === 'youtube.com' || host.endsWith('.youtube.com')
  } catch {
    return false
  }
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

function update(id, patch) {
  state.jobs = state.jobs.map((j) => (j.id === id ? { ...j, ...patch } : j))
  emit()
}

function createJob(body) {
  const contentUrl = body.content_url || body.youtube_url
  if (!contentUrl || !Array.isArray(body.detectors) || body.detectors.length === 0) {
    return json({ type: 'about:blank', title: 'Bad request', status: 400, detail: 'content_url and detectors are required.' }, 400)
  }
  const upload = state.uploads.find((u) => u.content_url === contentUrl)
  const seconds = upload?.metadata?.duration || UNKNOWN_DURATION_SECONDS
  const perSecond = body.detectors.reduce((t, n) => t + (DETECTORS.find((d) => d.name === n)?.price_per_second || 0), 0)
  const cost = Math.round(perSecond * seconds * 100) / 100
  if (cost > state.balance) {
    return json({ type: 'about:blank', title: 'Payment required', status: 402, detail: 'Not enough credit.' }, 402)
  }

  state.balance = Math.round((state.balance - cost) * 100) / 100
  const job = {
    id: `job_${Math.random().toString(36).slice(2, 8)}`,
    content_url: contentUrl,
    detectors: body.detectors,
    cost,
    status: 'QUEUED',
    error: null,
    created_at: new Date().toISOString(),
  }
  state.jobs = [job, ...state.jobs]
  emit()

  setTimeout(() => update(job.id, { status: 'RUNNING' }), 1500)
  setTimeout(() => {
    if (pipelineCanRead(contentUrl)) {
      update(job.id, { status: 'SUCCEEDED' })
    } else {
      update(job.id, {
        status: 'FAILED',
        error: 'chunk_video: parse_content_url could not read this link. Only YouTube links and files from My uploads are supported.',
      })
    }
  }, 4000)

  return json({ job }, 201)
}

export async function apiCall(path, options = {}) {
  await new Promise((r) => setTimeout(r, 150))
  const method = (options.method || 'GET').toUpperCase()
  if (method === 'GET' && path === '/v1/pricing/detectors') return json({ detectors: DETECTORS })
  if (method === 'GET' && path === '/v1/presets') return json({ presets: PRESETS })
  if (method === 'POST' && path === '/v1/jobs') return createJob(JSON.parse(options.body || '{}'))
  return json({ type: 'about:blank', title: 'Not found', status: 404 }, 404)
}
