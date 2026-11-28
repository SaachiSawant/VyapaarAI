import React, { useState, useEffect } from 'react'
import { Shield, ChevronDown, ChevronRight } from 'lucide-react'
import NavBar from '../components/NavBar'
import { getAuditLog, normalizeAuditLog, mockData } from '../api/client'

const FILTERS = ['All', 'Offers', 'Reorders', 'Docs', 'Errors']

const filterMap = {
  All: () => true,
  Offers: (r) => r.action === 'Offer Sent',
  Reorders: (r) => r.action === 'Reorder Draft',
  Docs: (r) => r.action === 'Credit Doc',
  Errors: (r) => r.status === 'error',
}

const statusConfig = {
  success: { label: 'Success', bg: 'bg-success/10', text: 'text-success' },
  pending: { label: 'Pending', bg: 'bg-amber/10', text: 'text-amber-dark' },
  error: { label: 'Error', bg: 'bg-danger/10', text: 'text-danger' },
}

export default function Audit() {
  const [log, setLog] = useState(mockData.auditLog)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('All')
  const [expanded, setExpanded] = useState(null)

  useEffect(() => {
    getAuditLog()
      .then((res) => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          setLog(normalizeAuditLog(res.data))
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const filtered = log.filter(filterMap[filter] || filterMap.All)

  const toggleRow = (id) => setExpanded((e) => (e === id ? null : id))

  return (
    <div className="min-h-screen bg-surface pb-20">
      <NavBar title="Audit Log" subtitle="All AI actions · Today" showBack />

      <div className="px-4 py-4 space-y-4">
        {/* Security banner */}
        <div
          className="flex items-start gap-3 rounded-xl px-4 py-3"
          style={{ backgroundColor: '#E8FBF3' }}
        >
          <Shield size={18} style={{ color: '#00A86B' }} className="flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-bold" style={{ color: '#005c3a' }}>
              Presidio PII Masking Active
            </p>
            <p className="text-xs mt-0.5" style={{ color: '#00A86B' }}>
              All customer data is masked before AI processing.{' '}
              <a href="#masking" className="underline font-semibold">
                Learn more ↓
              </a>
            </p>
          </div>
        </div>

        {/* Filter chips */}
        <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-0.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`flex-shrink-0 text-xs font-bold px-3 py-1.5 rounded-full transition-colors ${
                filter === f
                  ? 'text-white'
                  : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
              style={filter === f ? { backgroundColor: '#002970' } : {}}
            >
              {f}
            </button>
          ))}
        </div>

        {/* Audit table */}
        <div className="bg-white rounded-xl shadow-card overflow-hidden">
          {/* Header */}
          <div className="grid grid-cols-[64px_1fr_1fr_72px] gap-2 px-3 py-2 border-b border-gray-100">
            {['TIME', 'MASKED ID', 'ACTION', 'STATUS'].map((h) => (
              <span key={h} className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                {h}
              </span>
            ))}
          </div>

          {loading ? (
            <div className="space-y-0">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-12 bg-gray-200 animate-pulse m-2 rounded-lg" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-8 text-gray-400 text-sm">No entries for this filter</div>
          ) : (
            filtered.map((row, i) => {
              const sc = statusConfig[row.status] || statusConfig.pending
              const isExp = expanded === row.id
              return (
                <div key={row.id}>
                  <button
                    onClick={() => toggleRow(row.id)}
                    className={`w-full grid grid-cols-[64px_1fr_1fr_72px] gap-2 px-3 py-3 text-left transition-colors ${
                      i % 2 === 0 ? 'bg-white' : 'bg-gray-50/60'
                    } hover:bg-blue-50/40`}
                  >
                    <span className="text-xs text-gray-500 font-mono">{row.timestamp}</span>
                    <span className="text-xs font-mono text-gray-700 truncate">{row.maskedId}</span>
                    <span className="text-xs font-semibold text-gray-800 truncate">{row.action}</span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full text-center whitespace-nowrap ${sc.bg} ${sc.text}`}
                    >
                      {sc.label}
                    </span>
                  </button>

                  {isExp && (
                    <div className="px-4 pb-3 pt-1 bg-blue-50/40 border-t border-gray-100 text-xs text-gray-600">
                      <p className="font-semibold text-gray-800 mb-0.5">Details</p>
                      <p>{row.details}</p>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>

        {/* PII Masking Demo card */}
        <div
          id="masking"
          className="bg-white rounded-xl shadow-card overflow-hidden"
          style={{ borderLeft: '4px solid #F5A623' }}
        >
          <div className="px-4 pt-4 pb-3">
            <div className="flex items-center gap-2 mb-3">
              <Shield size={14} style={{ color: '#F5A623' }} />
              <span className="text-xs font-bold uppercase tracking-widest" style={{ color: '#c8841c' }}>
                🔍 PII Masking Active
              </span>
            </div>

            {/* Raw input */}
            <div className="rounded-lg px-3 py-2.5 mb-2" style={{ backgroundColor: '#FEE8E8' }}>
              <p className="text-[10px] font-bold text-danger mb-1 uppercase tracking-wider">
                Raw Input (never sent to AI)
              </p>
              <p className="text-xs font-mono text-red-800 leading-relaxed">
                Customer: Priya Sharma, +91-9876543210, upi@paytm
              </p>
            </div>

            <div className="text-center text-gray-400 text-sm font-bold py-1">↓ Presidio Masker</div>

            {/* Masked output */}
            <div className="rounded-lg px-3 py-2.5" style={{ backgroundColor: '#E8FBF3' }}>
              <p className="text-[10px] font-bold text-success mb-1 uppercase tracking-wider">
                Masked Output (sent to AI)
              </p>
              <p className="text-xs font-mono leading-relaxed" style={{ color: '#005c3a' }}>
                Customer: [PERSON], [PHONE_NUMBER], [UPI_ID]
              </p>
            </div>

            <p className="text-[10px] text-gray-400 mt-2 text-center">
              Powered by regex masker (Presidio-compatible)
            </p>
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { value: String(log.length), label: 'Actions logged' },
            { value: '100%', label: 'Merchant approved' },
            { value: '0', label: 'Auto-executions' },
          ].map(({ value, label }) => (
            <div key={label} className="bg-white rounded-xl shadow-card p-3 text-center">
              <p className="text-xl font-extrabold" style={{ color: '#002970' }}>{value}</p>
              <p className="text-[10px] text-gray-500 mt-0.5 leading-tight">{label}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
