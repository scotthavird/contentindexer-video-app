import { useEffect, useState, useSyncExternalStore } from 'react'
import NewJobModal from './components/modals/NewJobModal'
import { getState, subscribe } from './utils/api'

const STATUS_STYLE = {
  QUEUED: 'bg-rule text-ink',
  RUNNING: 'bg-marker text-[#0F1B2D]',
  SUCCEEDED: 'bg-[#2E9D6A] text-white',
  FAILED: 'bg-cut text-white',
}

let snapshot = { ...getState() }
subscribe(() => { snapshot = { ...getState() } })
const useStore = () => useSyncExternalStore(subscribe, () => snapshot)

export default function App() {
  const { balance, jobs, uploads } = useStore()
  const [open, setOpen] = useState(() => new URLSearchParams(window.location.search).has('new'))

  useEffect(() => {
    document.title = open ? 'New video · Video app' : 'Dashboard · Video app'
  }, [open])

  return (
    <div className="min-h-screen">
      <header className="border-b border-rule bg-sheet">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <p className="font-bold">Video app</p>
          <p className="ci-tc text-sm text-mute">Credit <span className="font-semibold text-ink">${balance.toFixed(2)}</span></p>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-10">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h1 className="ci-wide text-3xl font-bold">Your videos</h1>
            <p className="mt-1 text-mute">A demo app with a bug in it. The backend is pretend and runs in your browser.</p>
          </div>
          <button type="button" onClick={() => setOpen(true)} className="ci-btn-primary">New video</button>
        </div>

        {jobs.length === 0 ? (
          <p className="mt-8 rounded-xl bg-sheet p-8 text-mute ring-1 ring-rule">No videos yet. Click New video to start one.</p>
        ) : (
          <ul className="mt-8 divide-y divide-rule overflow-hidden rounded-xl bg-sheet ring-1 ring-rule">
            {jobs.map((job) => (
              <li key={job.id} className="px-5 py-4">
                <div className="flex items-center justify-between gap-4">
                  <p className="min-w-0 truncate font-medium">{job.content_url}</p>
                  <span className={`shrink-0 rounded px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[job.status]}`}>{job.status}</span>
                </div>
                <p className="ci-tc mt-1 text-sm text-mute">{job.detectors.join(', ')} · charged ${job.cost.toFixed(2)}</p>
                {job.error && <p className="mt-2 rounded-md bg-cut/10 p-2 text-sm">{job.error}</p>}
              </li>
            ))}
          </ul>
        )}
      </main>

      {open && (
        <NewJobModal
          userContent={uploads}
          onClose={() => setOpen(false)}
          onJobCreated={() => {}}
          onContentRefresh={() => {}}
        />
      )}
    </div>
  )
}
