import { useState } from 'react'
import { addUpload } from '../../utils/api'

// Stand-in for the real upload dialog: it records the file's name and length and keeps the bytes in the browser.
export default function UploadContentModal({ onClose, onContentAdded }) {
  const [file, setFile] = useState(null)

  const add = async () => {
    if (!file) return
    const duration = await new Promise((resolve) => {
      const v = document.createElement('video')
      v.preload = 'metadata'
      v.onloadedmetadata = () => resolve(Number.isFinite(v.duration) ? v.duration : null)
      v.onerror = () => resolve(null)
      v.src = URL.createObjectURL(file)
    })
    onContentAdded?.(addUpload({ name: file.name, duration }))
  }

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center bg-[#0B1422]/60 p-4" role="dialog" aria-modal="true" aria-labelledby="upload-title">
      <div className="w-full max-w-md rounded-xl bg-sheet p-6 text-ink shadow-2xl ring-1 ring-rule">
        <h2 id="upload-title" className="text-xl font-bold">Upload a video file</h2>
        <input type="file" accept="video/*" className="mt-4 block w-full text-sm" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="ci-focus rounded-md px-4 py-2 text-sm font-semibold text-mute hover:text-ink">Cancel</button>
          <button type="button" onClick={add} disabled={!file} className="ci-btn-primary">Add to My uploads</button>
        </div>
      </div>
    </div>
  )
}
