import React from 'react'
import { TrendingUp, TrendingDown, AlertTriangle } from 'lucide-react'

const deltaConfig = {
  up: {
    bg: 'bg-success/10',
    text: 'text-success',
    Icon: TrendingUp,
  },
  down: {
    bg: 'bg-danger/10',
    text: 'text-danger',
    Icon: TrendingDown,
  },
  warn: {
    bg: 'bg-amber/10',
    text: 'text-amber-dark',
    Icon: AlertTriangle,
  },
}

export default function StatChip({ icon: IconComp, label, value, delta, deltaType = 'up' }) {
  const cfg = deltaConfig[deltaType] || deltaConfig.up
  const { bg, text, Icon } = cfg

  return (
    <div className="bg-white rounded-xl p-3 shadow-card flex flex-col gap-1 min-w-0">
      <div className="flex items-center gap-1.5 text-gray-400">
        {IconComp && <IconComp size={13} strokeWidth={2} />}
        <span className="text-[11px] font-semibold uppercase tracking-widest truncate">
          {label}
        </span>
      </div>

      <div className="flex items-end justify-between gap-2 mt-0.5">
        <span className="text-lg font-bold text-gray-900 leading-none truncate">{value}</span>
        {delta && (
          <span
            className={`flex items-center gap-0.5 text-[11px] font-semibold px-1.5 py-0.5 rounded-full whitespace-nowrap ${bg} ${text}`}
          >
            <Icon size={10} strokeWidth={2.5} />
            {delta}
          </span>
        )}
      </div>
    </div>
  )
}
