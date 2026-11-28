import React from 'react'
import { CheckCircle, AlertTriangle, Circle } from 'lucide-react'

const statusIcon = {
  done: { Icon: CheckCircle, color: '#00A86B', segColor: '#00A86B' },
  in_progress: { Icon: AlertTriangle, color: '#F5A623', segColor: '#F5A623' },
  pending: { Icon: Circle, color: '#D1D5DB', segColor: '#E5E7EB' },
}

export default function CreditProgressBar({ steps }) {
  return (
    <div className="bg-white rounded-xl shadow-card p-4">
      <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-4">
        Credit Readiness Checklist
      </h3>

      {/* Vertical step list */}
      <div className="space-y-3 mb-5">
        {steps.map((step, i) => {
          const cfg = statusIcon[step.status] || statusIcon.pending
          const { Icon, color } = cfg
          return (
            <div key={i} className="flex items-start gap-3">
              <div className="flex-shrink-0 mt-0.5">
                <Icon size={18} style={{ color }} strokeWidth={2} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-gray-800">{step.label}</span>
                  <span
                    className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full ${
                      step.status === 'done'
                        ? 'bg-success/10 text-success'
                        : step.status === 'in_progress'
                        ? 'bg-amber/10 text-amber-dark'
                        : 'bg-gray-100 text-gray-400'
                    }`}
                  >
                    {step.status === 'done'
                      ? 'Done'
                      : step.status === 'in_progress'
                      ? 'In Progress'
                      : 'Pending'}
                  </span>
                </div>
                {step.detail && (
                  <p className="text-xs text-gray-500 mt-0.5">{step.detail}</p>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Horizontal segmented bar */}
      <div className="flex gap-1 h-2.5 rounded-full overflow-hidden">
        {steps.map((step, i) => {
          const cfg = statusIcon[step.status] || statusIcon.pending
          return (
            <div
              key={i}
              className="flex-1 rounded-full"
              style={{ backgroundColor: cfg.segColor }}
            />
          )
        })}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 mt-3">
        {[
          { status: 'done', label: 'Complete' },
          { status: 'in_progress', label: 'In Progress' },
          { status: 'pending', label: 'Pending' },
        ].map(({ status, label }) => {
          const cfg = statusIcon[status]
          return (
            <div key={status} className="flex items-center gap-1">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: cfg.segColor }}
              />
              <span className="text-[10px] text-gray-500">{label}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
