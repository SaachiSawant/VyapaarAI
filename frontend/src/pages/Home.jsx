import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, TrendingUp, ChevronRight, Zap, FileText, Shield, CreditCard } from 'lucide-react'
import NavBar from '../components/NavBar'
import {
  getTransactionSummary,
  getInventoryAlerts,
  getCreditScore,
  normalizeSummary,
  normalizeAlerts,
  mockData,
} from '../api/client'

const FALLBACK_SUMMARY = mockData.transactionSummary
const FALLBACK_ALERTS = mockData.inventoryAlerts

// 7-bar sparkline trending up
const SPARKLINE = [40, 55, 48, 65, 58, 72, 82]

function SkeletonBlock({ className = '' }) {
  return <div className={`bg-gray-200 animate-pulse rounded-lg ${className}`} />
}

export default function Home() {
  const [summary, setSummary] = useState(null)
  const [alerts, setAlerts] = useState([])
  const [creditScore, setCreditScore] = useState(78)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      getTransactionSummary().catch(() => ({ data: FALLBACK_SUMMARY })),
      getInventoryAlerts().catch(() => ({ data: FALLBACK_ALERTS })),
      getCreditScore().catch(() => ({ data: { score: 78 } })),
    ]).then(([sumRes, alertRes, creditRes]) => {
      const normalizedAlerts = normalizeAlerts(alertRes.data)
      setAlerts(normalizedAlerts)
      setSummary(normalizeSummary(sumRes.data, normalizedAlerts.length))
      if (creditRes?.data?.score != null) {
        setCreditScore(creditRes.data.score)
      }
      setLoading(false)
    })
  }, [])

  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  const alertCount = alerts.length || (summary?.alerts ?? 0)

  return (
    <div className="min-h-screen bg-surface pb-20">
      <NavBar
        title="Vyapaar AI"
        subtitle="Ramesh Kirana Store"
        rightContent={
          <span className="flex items-center gap-1 text-[10px] font-bold text-green-300">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
            Live
          </span>
        }
      />

      <div className="px-4 py-4 space-y-5">
        {/* Greeting */}
        <div>
          <h2 className="text-xl font-bold text-gray-900">
            Namaste, Ramesh bhai 👋
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Ramesh Kirana Store · {today}
          </p>
          <span className="inline-flex items-center gap-1.5 mt-2 text-xs font-bold text-success bg-success/10 px-2.5 py-1 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
            AI Active
          </span>
        </div>

        {/* Revenue card */}
        <div
          className="rounded-xl p-4 shadow-card"
          style={{ backgroundColor: '#002970' }}
        >
          {loading ? (
            <div className="space-y-2">
              <SkeletonBlock className="h-5 w-24 bg-white/20" />
              <SkeletonBlock className="h-10 w-40 bg-white/20" />
              <SkeletonBlock className="h-4 w-32 bg-white/20" />
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-white/60 text-xs font-semibold uppercase tracking-widest">
                    Today's Revenue
                  </p>
                  <p className="text-white text-3xl font-extrabold mt-1 leading-none">
                    ₹{(summary?.revenue ?? 12847).toLocaleString('en-IN')}
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="flex items-center gap-1 text-xs font-bold bg-success/20 text-green-300 px-2 py-0.5 rounded-full">
                      <TrendingUp size={10} />
                      {summary?.change ?? '+12%'} vs last week
                    </span>
                    {alertCount > 0 && (
                      <span className="flex items-center gap-1 text-xs font-bold bg-amber/20 text-amber px-2 py-0.5 rounded-full">
                        <AlertTriangle size={10} />
                        {alertCount} alerts
                      </span>
                    )}
                  </div>
                </div>

                {/* Sparkline SVG */}
                <svg width="72" height="40" viewBox="0 0 72 40" fill="none">
                  {SPARKLINE.map((v, i) => {
                    const x = i * 11 + 2
                    const h = (v / 100) * 36
                    const y = 40 - h
                    return (
                      <rect
                        key={i}
                        x={x}
                        y={y}
                        width={7}
                        height={h}
                        rx={2}
                        fill="rgba(255,255,255,0.3)"
                      />
                    )
                  })}
                </svg>
              </div>

              <div className="flex gap-4 mt-3 pt-3 border-t border-white/10">
                <div>
                  <p className="text-white/40 text-[10px] uppercase tracking-wider">Customers</p>
                  <p className="text-white font-bold text-sm">{summary?.customers ?? 214}</p>
                </div>
                <div>
                  <p className="text-white/40 text-[10px] uppercase tracking-wider">Transactions</p>
                  <p className="text-white font-bold text-sm">{summary?.transactions ?? 312}</p>
                </div>
                <div>
                  <p className="text-white/40 text-[10px] uppercase tracking-wider">Avg Ticket</p>
                  <p className="text-white font-bold text-sm">₹{summary?.avgTicket ?? 41}</p>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Quick actions */}
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-3">
            Quick Actions
          </p>
          <div className="grid grid-cols-2 gap-3">
            {[
              {
                label: 'Morning Brief',
                sub: 'Audio digest',
                to: '/digest',
                icon: <FileText size={20} style={{ color: '#002970' }} />,
                bg: 'bg-blue-50',
              },
              {
                label: 'AI Actions',
                sub: `${alertCount} pending`,
                to: '/actions',
                icon: <Zap size={20} style={{ color: '#F5A623' }} />,
                bg: 'bg-amber/10',
                badge: alertCount,
              },
              {
                label: 'Credit',
                sub: `Score: ${creditScore}/100`,
                to: '/credit',
                icon: <CreditCard size={20} style={{ color: '#00A86B' }} />,
                bg: 'bg-success/10',
              },
              {
                label: 'Audit Log',
                sub: '47 actions today',
                to: '/audit',
                icon: <Shield size={20} style={{ color: '#002970' }} />,
                bg: 'bg-blue-50',
              },
            ].map(({ label, sub, to, icon, bg, badge }) => (
              <Link
                key={to}
                to={to}
                className="bg-white rounded-xl p-3.5 shadow-card flex flex-col gap-2 active:scale-95 transition-transform relative overflow-hidden"
              >
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${bg}`}>
                  {icon}
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="font-bold text-gray-900 text-sm">{label}</p>
                    {badge ? (
                      <span className="text-[10px] font-black bg-amber text-white px-1.5 py-0.5 rounded-full" style={{ backgroundColor: '#F5A623' }}>
                        {badge}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-gray-500">{sub}</p>
                </div>
                <ChevronRight size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-300" />
              </Link>
            ))}
          </div>
        </div>

        {/* AI Insights */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-bold uppercase tracking-widest text-gray-400">
              AI Insights
            </p>
            <Link to="/actions" className="text-xs font-semibold text-navy" style={{ color: '#002970' }}>
              See all →
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3">
              <SkeletonBlock className="h-20" />
              <SkeletonBlock className="h-20" />
            </div>
          ) : (
            <div className="space-y-3">
              {(alerts.length > 0 ? alerts : FALLBACK_ALERTS).slice(0, 3).map((alert) => (
                <div
                  key={alert.id}
                  className="bg-white rounded-xl shadow-card p-3.5 overflow-hidden"
                  style={{
                    borderLeft: `4px solid ${alert.type === 'expiry' ? '#F5A623' : '#002970'}`,
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-1.5 mb-1">
                        <AlertTriangle
                          size={12}
                          style={{ color: alert.type === 'expiry' ? '#F5A623' : '#002970' }}
                        />
                        <span
                          className="text-[10px] font-bold uppercase tracking-wider"
                          style={{ color: alert.type === 'expiry' ? '#c8841c' : '#002970' }}
                        >
                          {alert.type === 'expiry' ? 'Expiry Alert' : 'Low Stock'}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-gray-900">{alert.product}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{alert.message}</p>
                    </div>
                    <Link
                      to="/actions"
                      className="flex-shrink-0 text-xs font-bold px-2.5 py-1.5 rounded-lg border"
                      style={{ borderColor: '#002970', color: '#002970' }}
                    >
                      Review
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
