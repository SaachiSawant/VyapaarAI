import React, { createContext, useContext, useState, useCallback } from 'react'
import { Routes, Route } from 'react-router-dom'
import BottomNav from './components/BottomNav'
import Home from './pages/Home'
import Digest from './pages/Digest'
import Actions from './pages/Actions'
import Credit from './pages/Credit'
import Audit from './pages/Audit'
import { CheckCircle, XCircle } from 'lucide-react'

// ─── Toast Context ─────────────────────────────────────────────────────────────
export const ToastContext = createContext(null)

export function useToast() {
  return useContext(ToastContext)
}

function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const showToast = useCallback(({ message, type = 'success' }) => {
    const id = Date.now()
    setToasts((t) => [...t, { id, message, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3000)
  }, [])

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      {/* Toast stack */}
      <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-full max-w-[390px] px-4 space-y-2 pointer-events-none">
        {toasts.map(({ id, message, type }) => (
          <div
            key={id}
            className={`flex items-center gap-2 text-white text-sm font-bold px-4 py-3 rounded-xl shadow-lg pointer-events-auto ${
              type === 'error' ? 'bg-danger' : 'bg-success'
            }`}
            style={type === 'error' ? { backgroundColor: '#E53935' } : { backgroundColor: '#00A86B' }}
          >
            {type === 'error' ? <XCircle size={16} /> : <CheckCircle size={16} />}
            {message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

// ─── App ───────────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <ToastProvider>
      <div className="max-w-[390px] mx-auto min-h-screen bg-surface relative">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/digest" element={<Digest />} />
          <Route path="/actions" element={<Actions />} />
          <Route path="/credit" element={<Credit />} />
          <Route path="/audit" element={<Audit />} />
        </Routes>
        <BottomNav />
      </div>
    </ToastProvider>
  )
}
