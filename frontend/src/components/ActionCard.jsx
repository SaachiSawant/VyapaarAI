import React, { useState } from 'react'
import {
  CheckCircle,
  XCircle,
  Clock,
  MessageCircle,
  Download,
  ChevronDown,
  Sparkles,
} from 'lucide-react'

const typeColors = {
  offer: { dot: '#F5A623', bg: 'bg-amber/10', text: 'text-amber-dark' },
  reorder: { dot: '#002970', bg: 'bg-blue-50', text: 'text-navy' },
  credit: { dot: '#00A86B', bg: 'bg-success/10', text: 'text-success' },
}

const statusConfig = {
  pending: {
    label: 'Pending',
    bg: 'bg-amber/10',
    text: 'text-amber-dark',
    border: '#F5A623',
    Icon: Clock,
  },
  done: {
    label: 'Completed',
    bg: 'bg-success/10',
    text: 'text-success',
    border: '#00A86B',
    Icon: CheckCircle,
  },
  dismissed: {
    label: 'Dismissed',
    bg: 'bg-gray-100',
    text: 'text-gray-500',
    border: '#D1D5DB',
    Icon: XCircle,
  },
}

export default function ActionCard({ action, onConfirm, onDismiss }) {
  const [expanded, setExpanded] = useState(false)
  const sc = statusConfig[action.status] || statusConfig.pending
  const tc = typeColors[action.type] || typeColors.offer

  return (
    <div
      className="bg-white rounded-xl shadow-card overflow-hidden"
      style={{ borderLeft: `4px solid ${sc.border}` }}
    >
      {/* Header */}
      <div className="px-4 pt-4 pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-gray-900 text-sm leading-tight">{action.title}</h3>
            <p className="text-gray-500 text-xs mt-0.5">{action.details}</p>
          </div>
          {/* Status pill */}
          <span
            className={`flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap flex-shrink-0 ${sc.bg} ${sc.text}`}
          >
            <sc.Icon size={10} />
            {sc.label}
          </span>
        </div>

        {/* AI Reasoning chip */}
        <div
          className={`mt-3 flex items-start gap-2 rounded-lg px-3 py-2 ${tc.bg}`}
        >
          <Sparkles size={13} className="mt-0.5 flex-shrink-0" style={{ color: tc.dot }} />
          <p className={`text-xs leading-relaxed ${tc.text}`}>{action.reasoning}</p>
        </div>

        {/* Impact chips */}
        {action.impact && action.impact.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {action.impact.map((chip, i) => (
              <span
                key={i}
                className="text-[11px] font-semibold bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full"
              >
                {chip}
              </span>
            ))}
          </div>
        )}

        {/* WhatsApp preview */}
        {action.whatsappPreview && (
          <div className="mt-3 rounded-lg p-3" style={{ backgroundColor: '#e7f8ef' }}>
            <div className="flex items-center gap-1.5 mb-1.5">
              <MessageCircle size={12} style={{ color: '#25D366' }} />
              <span className="text-[11px] font-bold text-gray-700">WhatsApp Preview</span>
            </div>
            <p className="text-xs text-gray-800 leading-relaxed whitespace-pre-line font-mono">
              {action.whatsappPreview}
            </p>
          </div>
        )}
      </div>

      {/* Action buttons */}
      {action.status === 'pending' && (
        <div className="flex gap-2 px-4 pb-4">
          <button
            onClick={() => onConfirm && onConfirm(action)}
            className="flex-1 bg-navy text-white text-sm font-bold rounded-lg py-2.5 active:scale-95 transition-transform"
            style={{ backgroundColor: '#002970' }}
          >
            1-Tap Confirm ✓
          </button>
          <button
            onClick={() => onDismiss && onDismiss(action)}
            className="px-4 text-gray-500 text-sm font-semibold border border-gray-200 rounded-lg py-2.5 active:scale-95 transition-transform bg-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Done: download for credit type */}
      {action.status === 'done' && action.type === 'credit' && (
        <div className="px-4 pb-4">
          <a
            href="/api/credit/pdf"
            download="credit-report.pdf"
            className="flex items-center justify-center gap-2 w-full border border-success text-success text-sm font-bold rounded-lg py-2.5 active:scale-95 transition-transform"
            style={{ color: '#00A86B', borderColor: '#00A86B' }}
          >
            <Download size={15} />
            Download Credit Package PDF
          </a>
        </div>
      )}

      {/* Expand details toggle */}
      <button
        onClick={() => setExpanded((e) => !e)}
        className="w-full flex items-center justify-center gap-1 py-2 border-t border-gray-100 text-xs text-gray-400 hover:bg-gray-50 transition-colors"
      >
        <ChevronDown
          size={14}
          className={`transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
        {expanded ? 'Hide details' : 'More details'}
      </button>

      {expanded && (
        <div className="px-4 pb-4 text-xs text-gray-600 space-y-1 bg-gray-50">
          <p className="pt-2 font-semibold text-gray-700">Action ID: {action.id}</p>
          <p>Type: {action.type}</p>
          <p>Status: {action.status}</p>
        </div>
      )}
    </div>
  )
}
