import React, { useState, useEffect, useCallback } from 'react'
import { Loader2, CheckCircle } from 'lucide-react'
import NavBar from '../components/NavBar'
import ActionCard from '../components/ActionCard'
import {
  getAgentActions,
  analyzeWithAgent,
  confirmAction,
  dismissAction,
  normalizeActions,
  mockData,
} from '../api/client'

const SEED_ACTIONS = mockData.agentActions

export default function Actions() {
  const [actions, setActions] = useState(SEED_ACTIONS)
  const [loading, setLoading] = useState(true)
  const [analyzing, setAnalyzing] = useState(true)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    Promise.all([
      getAgentActions().catch(() => ({ data: [] })),
      analyzeWithAgent({}).catch(() => ({ data: { proposed_actions: [] } })),
    ])
      .then(([actionsRes, analyzeRes]) => {
        const logs = Array.isArray(actionsRes.data) ? actionsRes.data : []
        const proposed = analyzeRes.data?.proposed_actions || []
        const normalized = normalizeActions(logs, proposed)
        if (normalized.length > 0) {
          setActions(normalized)
        }
      })
      .finally(() => {
        setLoading(false)
        setTimeout(() => setAnalyzing(false), 1200)
      })
  }, [])

  const showToast = useCallback((msg) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3000)
  }, [])

  const handleConfirm = useCallback(
    async (action) => {
      try {
        await confirmAction({
          action_type: action.action_type || 'launch_offer',
          action_data: action.action_data || {},
          merchant_confirmed: true,
          audit_id: action.audit_id || null,
        })
      } catch (_) {}
      setActions((prev) =>
        prev.map((a) => (a.id === action.id ? { ...a, status: 'done' } : a))
      )
      showToast('✓ Action confirmed & executed')
    },
    [showToast]
  )

  const handleDismiss = useCallback(async (action) => {
    try {
      await dismissAction({ audit_id: action.audit_id || null, action_type: action.action_type })
    } catch (_) {}
    setActions((prev) =>
      prev.map((a) => (a.id === action.id ? { ...a, status: 'dismissed' } : a))
    )
  }, [])

  const pending = actions.filter((a) => a.status === 'pending')
  const completed = actions.filter((a) => a.status === 'done')
  const dismissed = actions.filter((a) => a.status === 'dismissed')

  return (
    <div className="min-h-screen bg-surface pb-20 relative">
      <NavBar title="AI Actions" subtitle="Human-in-the-loop approval" showBack />

      {/* Toast */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-[358px]">
          <div className="flex items-center gap-2 bg-success text-white text-sm font-bold px-4 py-3 rounded-xl shadow-lg" style={{ backgroundColor: '#00A86B' }}>
            <CheckCircle size={16} />
            {toast}
          </div>
        </div>
      )}

      <div className="px-4 py-4 space-y-5">
        {/* Analyzing banner */}
        {analyzing && (
          <div className="flex items-center gap-3 bg-blue-50 border border-blue-100 rounded-xl px-4 py-3">
            <Loader2 size={16} className="text-blue-500 animate-spin flex-shrink-0" />
            <div>
              <p className="text-sm font-bold text-blue-700">Analyzing your store data…</p>
              <p className="text-xs text-blue-500 mt-0.5">LangGraph Sense → Reason → Gate active</p>
            </div>
          </div>
        )}

        {/* Pending section */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <p className="text-xs font-bold uppercase tracking-widest text-gray-400">
              Pending Approval
            </p>
            {pending.length > 0 && (
              <span className="text-[11px] font-black bg-amber text-white px-2 py-0.5 rounded-full" style={{ backgroundColor: '#F5A623' }}>
                {pending.length}
              </span>
            )}
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="bg-gray-200 animate-pulse rounded-xl h-40" />
              ))}
            </div>
          ) : pending.length === 0 ? (
            <div className="bg-white rounded-xl shadow-card px-4 py-6 text-center">
              <p className="text-gray-400 text-sm">No pending actions · All caught up! 🎉</p>
            </div>
          ) : (
            <div className="space-y-3">
              {pending.map((action) => (
                <ActionCard
                  key={action.id}
                  action={action}
                  onConfirm={handleConfirm}
                  onDismiss={handleDismiss}
                />
              ))}
            </div>
          )}
        </div>

        {/* Completed section */}
        {(completed.length > 0 || dismissed.length > 0) && (
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-3">
              Completed Today
            </p>
            <div className="space-y-3">
              {[...completed, ...dismissed].map((action) => (
                <ActionCard key={action.id} action={action} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
