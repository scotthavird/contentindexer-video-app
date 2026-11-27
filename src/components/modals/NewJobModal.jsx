import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useToast } from '../../context/ToastContext'
import { apiCall } from '../../utils/api'
import { trackCreateJob } from '../../utils/analytics'
import UploadContentModal from './UploadContentModal'

// What people want back, in their words. Each maps to a detector set; "custom" shows the full list.
export const INTENTS = [
  {
    id: 'slides',
    title: 'Slides and transcript',
    body: 'One image per slide or screen, paired with what was said. Download it as a folder for Cursor, Claude or ChatGPT.',
    detectors: ['screen_slides', 'transcription'],
    requires: 'screen_slides',
  },
  {
    id: 'editor',
    title: 'Markers for my editor',
    body: 'Faces, shot changes and dialogue as timeline markers for Premiere, Final Cut and Resolve.',
    detectors: ['face_detection', 'shot_detection', 'transcription'],
    preset: 'video_editor',
  },
  {
    id: 'custom',
    title: 'Pick detectors myself',
    body: 'Choose from every detector: objects, poses, embeddings, colour and more.',
    detectors: [],
  },
]

const FALLBACK_DETECTORS = [
  { name: 'face_detection', display_name: 'Face Detection', price_per_second: 0.001 },
  { name: 'shot_detection', display_name: 'Shot Detection', price_per_second: 0.001 },
]

// The pipeline only reads YouTube links and our own uploads; any other link fails after the charge.
const YOUTUBE_URL = /^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i

function isAvailable(d) {
  return d.is_available === true || d.is_available === 1 || d.is_available === '1'
}

async function problemMessage(response, fallback) {
  try {
    const body = await response.json()
    return body.detail || body.title || body.error?.message || body.message || fallback
  } catch {
    return fallback
  }
}

export default function NewJobModal({ onClose, onJobCreated, userContent = [], onContentRefresh, initialPreset = null, initialIntent = null }) {
  const { showToast } = useToast()
  const [searchParams] = useSearchParams()
  const [detectors, setDetectors] = useState([])
  const [presets, setPresets] = useState([])
  const [loadingCatalog, setLoadingCatalog] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [intent, setIntent] = useState(initialIntent || searchParams.get('new') || 'slides')
  const [selected, setSelected] = useState([])
  const [source, setSource] = useState(userContent.length > 0 ? 'library' : 'url')
  const [contentId, setContentId] = useState(userContent[0]?.id || null)
  const [url, setUrl] = useState('')
  const [showUploadModal, setShowUploadModal] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [dRes, pRes] = await Promise.all([
          apiCall('/v1/pricing/detectors'),
          apiCall('/v1/presets').catch(() => ({ ok: false })),
        ])
        const dData = dRes.ok ? await dRes.json() : null
        const list = dData ? (dData.detectors || (Array.isArray(dData) ? dData : [])).filter(isAvailable) : FALLBACK_DETECTORS
        const pData = pRes.ok ? await pRes.json() : null
        if (!cancelled) {
          setDetectors(list)
          setPresets(pData?.presets || [])
        }
      } catch {
        if (!cancelled) setDetectors(FALLBACK_DETECTORS)
      } finally {
        if (!cancelled) setLoadingCatalog(false)
      }
    })()
    return () => { cancelled = true }
  }, [])

  const names = useMemo(() => new Set(detectors.map((d) => d.name)), [detectors])
  const intentDef = INTENTS.find((i) => i.id === intent) || INTENTS[0]
  const intentAvailable = (i) => !i.requires || names.has(i.requires)

  // Apply the intent's detector set once the catalog is in (or an explicit preset from the URL/prop).
  useEffect(() => {
    if (loadingCatalog) return
    const presetName = searchParams.get('preset') || initialPreset
    const preset = presetName && presets.find((p) => p.name === presetName)
    if (preset) {
      setIntent('custom')
      setSelected((preset.detector_ids || []).filter((n) => names.has(n)))
      return
    }
    if (intent === 'custom') return
    const editorPreset = intentDef.preset && presets.find((p) => p.name === intentDef.preset)
    const wanted = editorPreset?.detector_ids || intentDef.detectors
    setSelected(wanted.filter((n) => names.has(n)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingCatalog, intent, presets])

  useEffect(() => {
    if (!contentId && userContent.length > 0) setContentId(userContent[0].id)
  }, [userContent, contentId])

  const selectedContent = userContent.find((c) => c.id === contentId)
  const duration = selectedContent?.metadata?.duration || null
  const perSecond = selected.reduce((t, n) => t + (detectors.find((d) => d.name === n)?.price_per_second || 0), 0)
  const perMinute = perSecond * 60
  const estimate = duration ? perSecond * duration : null

  const slidesBlocked = intent === 'slides' && !loadingCatalog && !intentAvailable(intentDef)
  const contentUrl = source === 'library'
    ? selectedContent?.canonical_url || selectedContent?.content_url || selectedContent?.url
    : url.trim()
  const urlUnsupported = source === 'url' && !!contentUrl && !YOUTUBE_URL.test(contentUrl)
  const canSubmit = !submitting && !loadingCatalog && !slidesBlocked && selected.length > 0 && !!contentUrl && !urlUnsupported

  const toggle = (name) => setSelected((s) => (s.includes(name) ? s.filter((n) => n !== name) : [...s, name]))

  const submit = async (e) => {
    e?.preventDefault()
    if (!canSubmit) return
    setError(null)
    setSubmitting(true)
    try {
      const response = await apiCall('/v1/jobs', {
        method: 'POST',
        body: JSON.stringify(source === 'url'
          ? { youtube_url: contentUrl, content_url: contentUrl, detectors: selected }
          : { content_url: contentUrl, detectors: selected }),
      })
      if (response.status === 401) return // apiCall already sent the user to sign in
      if (!response.ok) {
        const msg = await problemMessage(response, `The job couldn’t be started (HTTP ${response.status}).`)
        setError(msg)
        return
      }
      const data = await response.json().catch(() => ({}))
      trackCreateJob(selected.join(','))
      showToast('success', 'Your video is processing. It will appear in the list below.', 'Started')
      onJobCreated?.(data.job || data)
      onClose()
    } catch (err) {
      setError(err.message || 'The job couldn’t be started. Check your connection and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const tabCls = (on) =>
    `ci-focus rounded-md px-3 py-1.5 text-sm font-semibold ${on ? 'bg-ink text-paper' : 'text-mute hover:text-ink'}`

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1422]/60 p-4" role="dialog" aria-modal="true" aria-labelledby="new-job-title">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-sheet text-ink shadow-2xl ring-1 ring-rule">
        <div className="flex items-start justify-between border-b border-rule px-6 py-5">
          <div>
            <h2 id="new-job-title" className="ci-wide text-2xl font-bold">New video</h2>
            <p className="mt-1 text-sm text-mute">Choose what you want back, then the video.</p>
          </div>
          <button type="button" onClick={onClose} className="ci-focus rounded-md p-1 text-2xl leading-none text-mute hover:text-ink" aria-label="Close">×</button>
        </div>

        <form onSubmit={submit} className="flex-1 space-y-8 overflow-y-auto px-6 py-6">
          <fieldset>
            <legend className="text-sm font-semibold">What do you want back?</legend>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {INTENTS.map((i) => {
                const on = intent === i.id
                const unavailable = !loadingCatalog && !intentAvailable(i)
                return (
                  <label
                    key={i.id}
                    className={`relative flex cursor-pointer flex-col rounded-lg p-4 ring-1 transition-colors ${on ? 'bg-paper ring-2 ring-ink' : 'ring-rule hover:ring-ink/40'}`}
                  >
                    <input type="radio" name="intent" value={i.id} checked={on} onChange={() => setIntent(i.id)} className="sr-only" />
                    {on && <span className="absolute left-0 top-3 h-6 w-1 rounded-r bg-marker" aria-hidden="true" />}
                    <span className="font-bold leading-snug">{i.title}</span>
                    <span className="mt-1 text-sm leading-relaxed text-mute">{i.body}</span>
                    {unavailable && <span className="mt-2 text-xs font-semibold text-mute">Not switched on for this account yet</span>}
                  </label>
                )
              })}
            </div>
            {slidesBlocked && (
              <p className="mt-3 rounded-md bg-paper p-3 text-sm ring-1 ring-rule">
                Slide extraction isn’t switched on yet. It’s being rolled out now; pick another option or check back
                soon.
              </p>
            )}
          </fieldset>

          {intent === 'custom' && (
            <fieldset>
              <legend className="text-sm font-semibold">Detectors</legend>
              {loadingCatalog ? (
                <p className="mt-3 text-sm text-mute">Loading detectors…</p>
              ) : (
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {detectors.map((d) => {
                    const on = selected.includes(d.name)
                    return (
                      <label key={d.name} className={`flex cursor-pointer items-start gap-2 rounded-md p-3 text-sm ring-1 ${on ? 'bg-paper ring-ink' : 'ring-rule hover:ring-ink/40'}`}>
                        <input type="checkbox" checked={on} onChange={() => toggle(d.name)} className="mt-0.5 accent-[#0F1B2D]" />
                        <span>
                          <span className="block font-semibold">{d.display_name}</span>
                          <span className="ci-tc text-xs text-mute">${(d.price_per_second * 60).toFixed(2)}/min</span>
                        </span>
                      </label>
                    )
                  })}
                </div>
              )}
            </fieldset>
          )}

          <fieldset>
            <legend className="text-sm font-semibold">Which video?</legend>
            <div className="mt-3 flex gap-1 rounded-lg bg-paper p-1 ring-1 ring-rule" role="tablist">
              <button type="button" role="tab" aria-selected={source === 'url'} className={tabCls(source === 'url')} onClick={() => setSource('url')}>Paste a link</button>
              <button type="button" role="tab" aria-selected={source === 'library'} className={tabCls(source === 'library')} onClick={() => setSource('library')}>My uploads</button>
            </div>

            {source === 'url' ? (
              <div className="mt-3">
                <label htmlFor="video-url" className="sr-only">Video link</label>
                <input
                  id="video-url"
                  type="url"
                  inputMode="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://youtu.be/…"
                  aria-invalid={urlUnsupported}
                  aria-describedby="video-url-hint"
                  className="ci-focus w-full rounded-md bg-sheet px-4 py-3 text-ink ring-1 ring-rule placeholder:text-mute/70"
                />
                {urlUnsupported ? (
                  <p id="video-url-hint" role="alert" className="mt-2 text-xs text-ink">
                    Only YouTube links work here. For any other video, download it and add it in{' '}
                    <button type="button" onClick={() => setSource('library')} className="ci-focus font-semibold underline">My uploads</button>.
                  </p>
                ) : (
                  <p id="video-url-hint" className="mt-2 text-xs text-mute">Only YouTube links work here. For any other video, use My uploads.</p>
                )}
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(true)}
                  className="ci-focus w-full rounded-md border-2 border-dashed border-rule px-4 py-4 text-sm font-semibold text-mute hover:border-ink/40 hover:text-ink"
                >
                  Upload a video file
                </button>
                {userContent.length === 0 ? (
                  <p className="text-sm text-mute">Nothing uploaded yet.</p>
                ) : (
                  <ul className="max-h-48 space-y-1 overflow-y-auto">
                    {userContent.map((c) => (
                      <li key={c.id}>
                        <label className={`flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm ring-1 ${contentId === c.id ? 'bg-paper ring-ink' : 'ring-transparent hover:bg-paper'}`}>
                          <input type="radio" name="content" checked={contentId === c.id} onChange={() => setContentId(c.id)} className="accent-[#0F1B2D]" />
                          <span className="min-w-0 flex-1 truncate font-medium">{c.file_name || c.title || 'Untitled'}</span>
                          {c.metadata?.duration && (
                            <span className="ci-tc text-xs text-mute">{Math.floor(c.metadata.duration / 60)}:{String(Math.round(c.metadata.duration % 60)).padStart(2, '0')}</span>
                          )}
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </fieldset>

          {error && (
            <p role="alert" className="rounded-md border-l-4 border-cut bg-cut/10 p-3 text-sm">
              {error}
            </p>
          )}
        </form>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-rule bg-paper px-6 py-4">
          <p className="ci-tc text-sm text-mute" aria-live="polite">
            {selected.length === 0
              ? 'Pick at least one output.'
              : estimate !== null
                ? <>About <span className="font-semibold text-ink">${estimate.toFixed(2)}</span> for this video (${perMinute.toFixed(2)}/min)</>
                : <><span className="font-semibold text-ink">${perMinute.toFixed(2)}</span> per minute of video, billed per second</>}
          </p>
          <button type="button" onClick={submit} disabled={!canSubmit} className="ci-btn-primary">
            {submitting ? 'Starting…' : 'Start processing'}
          </button>
        </div>
      </div>

      {showUploadModal && (
        <UploadContentModal
          onClose={() => setShowUploadModal(false)}
          onContentAdded={(newContent) => {
            onContentRefresh?.()
            if (newContent?.id) setContentId(newContent.id)
            setSource('library')
            setShowUploadModal(false)
          }}
        />
      )}
    </div>
  )
}
