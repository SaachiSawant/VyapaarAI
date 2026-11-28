import React from 'react'
import { NavLink } from 'react-router-dom'
import { Home, Mic, Zap, CreditCard, Shield } from 'lucide-react'

const tabs = [
  { to: '/', icon: Home, label: 'Home' },
  { to: '/digest', icon: Mic, label: 'Digest' },
  { to: '/actions', icon: Zap, label: 'Actions' },
  { to: '/credit', icon: CreditCard, label: 'Credit' },
  { to: '/audit', icon: Shield, label: 'Audit' },
]

export default function BottomNav() {
  return (
    <nav
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[390px] bg-white z-40"
      style={{ boxShadow: '0 -2px 10px rgba(0,0,0,0.05)' }}
    >
      <div className="flex items-stretch h-16">
        {tabs.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center flex-1 relative transition-colors ${
                isActive ? 'text-navy' : 'text-gray-400 hover:text-gray-600'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-1 rounded-b-full"
                    style={{ backgroundColor: '#002970' }}
                  />
                )}
                <Icon
                  size={22}
                  strokeWidth={isActive ? 2.5 : 1.8}
                  style={{ color: isActive ? '#002970' : undefined }}
                />
                <span
                  className="text-[10px] mt-0.5 font-semibold tracking-wide"
                  style={{ color: isActive ? '#002970' : undefined }}
                >
                  {label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </div>

      {/* iOS safe area bottom padding */}
      <div className="h-safe-area-inset-bottom" />
    </nav>
  )
}
