import { createContext, useCallback, useContext, useState } from 'react'

const ToastContext = createContext({ showToast: () => {} })

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null)
  const showToast = useCallback((type, message, title) => {
    setToast({ type, message, title })
    setTimeout(() => setToast(null), 4000)
  }, [])
  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast && (
        <div role="status" className="fixed bottom-4 right-4 z-[60] max-w-sm rounded-lg bg-sheet p-4 text-sm shadow-lg ring-1 ring-rule">
          {toast.title && <p className="font-semibold">{toast.title}</p>}
          <p className="text-mute">{toast.message}</p>
        </div>
      )}
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
