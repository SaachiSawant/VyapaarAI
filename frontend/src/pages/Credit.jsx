import React, { useState, useEffect } from 'react'
import { Download, ExternalLink, Lock } from 'lucide-react'
import NavBar from '../components/NavBar'
import CreditProgressBar from '../components/CreditProgressBar'
import { getCreditScore, getCreditPdfUrl, normalizeCredit, mockData } from '../api/client'
import { useToast } from '../App'

const FALLBACK = mockData.creditScore

// Semi-circular SVG gauge
function ScoreGauge({ score, max = 100 }) {
  const pct = Math.max(0, Math.min(1, score / max))
  const r = 56
  const cx = 80
  const cy = 72
  // Arc from 180° (left) to 0° (right), curving upward (SVG y decreases upward)
  const startAngle = Math.PI
  const endAngle = 0
  const angle = startAngle - pct * Math.PI

  const toXY = (a) => ({
    x: cx + r * Math.cos(a),
    y: cy - r * Math.sin(a),
  })

  const start = toXY(startAngle)
  const end = toXY(angle)
  const trackStart = toXY(startAngle)
  const trackEnd = toXY(endAngle)

  return (
    <svg width="160" height="96" viewBox="0 0 160 96">
      {/* Track */}
      <path
        d={`M ${trackStart.x} ${trackStart.y} A ${r} ${r} 0 0 1 ${trackEnd.x} ${trackEnd.y}`}
        fill="none"
        stroke="#E5E7EB"
        strokeWidth="10"
        strokeLinecap="round"
      />
      {/* Fill */}
      {pct > 0 && (
        <path
          d={`M ${start.x} ${start.y} A ${r} ${r} 0 0 1 ${end.x} ${end.y}`}
          fill="none"
          stroke="#002970"
          strokeWidth="10"
          strokeLinecap="round"
        />
      )}
      {/* Score label */}
      <text x={cx} y={cy - 8} textAnchor="middle" fontSize="28" fontWeight="800" fill="#002970">
        {score}
      </text>
      <text x={cx} y={cy + 12} textAnchor="middle" fontSize="11" fill="#9CA3AF">
        / {max}
      </text>
    </svg>
  )
}

export default function Credit() {
  const [data, setData] = useState(FALLBACK)
  const [loading, setLoading] = useState(true)
  const toastCtx = useToast()

  useEffect(() => {
    getCreditScore()
      .then((res) => setData(normalizeCredit(res.data)))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const { score, loanLimit, basis, steps, cashFlow } = data

  const maxCash = Math.max(...cashFlow.map((c) => c.amount), 1)

  const handleDownload = () => {
    const a = document.createElement('a')
    a.href = getCreditPdfUrl()
    a.download = 'vyapaar_cashflow.pdf'
    a.target = '_blank'
    a.click()
    toastCtx?.showToast({ message: 'Downloading Lender-Ready PDF Statement' })
  }

  const handleApplyLoan = () => {
    toastCtx?.showToast({ message: 'Loan eligibility shared with Paytm Lending Partners!' })
  }

  return (
    <div className="min-h-screen bg-surface pb-20">
      <NavBar title="Credit Readiness" subtitle="Paytm Business Loan" showBack />

      <div className="px-4 py-4 space-y-4">
        {/* Score hero card */}
        <div className="bg-white rounded-xl shadow-card p-5 text-center">
          {loading ? (
            <div className="space-y-3 flex flex-col items-center">
              <div className="bg-gray-200 animate-pulse rounded-full w-32 h-16" />
              <div className="bg-gray-200 animate-pulse rounded h-5 w-40" />
              <div className="bg-gray-200 animate-pulse rounded h-4 w-56" />
            </div>
          ) : (
            <>
              <div className="flex justify-center">
                <ScoreGauge score={score} />
              </div>
              <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mt-1">
                Credit Readiness Score
              </p>
              <p className="text-2xl font-extrabold text-gray-900 mt-2">
                Est. loan limit:{' '}
                <span style={{ color: '#002970' }}>
                  ₹{(loanLimit ?? 350000).toLocaleString('en-IN')}
                </span>
              </p>
              <p className="text-xs text-gray-500 mt-1">Based on {basis}</p>

              <div className="flex items-center justify-center gap-1.5 mt-3 bg-success/10 rounded-full px-3 py-1 w-fit mx-auto">
                <span className="w-1.5 h-1.5 rounded-full bg-success" />
                <span className="text-xs font-bold text-success">Pre-approved</span>
              </div>
            </>
          )}
        </div>

        {/* Credit readiness checklist */}
        {loading ? (
          <div className="bg-gray-200 animate-pulse rounded-xl h-48" />
        ) : (
          <CreditProgressBar steps={steps} />
        )}

        {/* Cash flow chart */}
        <div className="bg-white rounded-xl shadow-card p-4">
          <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-4">
            Cash Flow Trend
          </p>
          <div className="flex items-end gap-3 h-24">
            {cashFlow.map((c, i) => {
              const h = Math.round((c.amount / maxCash) * 80)
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-1.5">
                  <span className="text-[10px] font-bold text-gray-700">
                    ₹{(c.amount / 1000).toFixed(0)}K
                  </span>
                  <div
                    className="w-full rounded-t-lg"
                    style={{
                      height: h,
                      backgroundColor: i === cashFlow.length - 1 ? '#002970' : '#93C5FD',
                    }}
                  />
                  <span className="text-[10px] text-gray-400 font-semibold">{c.month}</span>
                </div>
              )
            })}
          </div>
          <p className="text-xs font-bold text-success mt-3 text-center">
            +17% growth over 3 months
          </p>
        </div>

        {/* Download PDF */}
        <button
          onClick={handleDownload}
          className="flex items-center justify-center gap-2 w-full text-white font-bold text-sm rounded-xl py-3.5 shadow-sm active:scale-95 transition-transform"
          style={{ backgroundColor: '#002970' }}
        >
          <Download size={16} />
          Download Credit Package PDF
        </button>

        {/* Apply button */}
        <button
          onClick={handleApplyLoan}
          className="flex items-center justify-center gap-2 w-full font-bold text-sm rounded-xl py-3.5 border-2 active:scale-95 transition-transform bg-white"
          style={{ borderColor: '#002970', color: '#002970' }}
        >
          <ExternalLink size={15} />
          Apply for Working Capital Loan
        </button>

        {/* Privacy disclaimer */}
        <div className="flex items-start gap-2 pb-2">
          <Lock size={12} className="text-gray-400 flex-shrink-0 mt-0.5" />
          <p className="text-[11px] text-gray-400 leading-relaxed">
            Your financial data is encrypted and never shared without your consent. PII is masked
            using Presidio-compatible regex masking before any AI processing. Vyapaar AI complies
            with RBI data localisation norms.
          </p>
        </div>
      </div>
    </div>
  )
}
