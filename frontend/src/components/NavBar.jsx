import React from 'react'
import { ArrowLeft } from 'lucide-react'

export default function NavBar({ title, subtitle, showBack = false, rightContent }) {
  return (
    <header
      className="sticky top-0 z-40 w-full"
      style={{ backgroundColor: '#002970' }}
    >
      <div className="flex items-center justify-between px-4 py-3">
        {/* Left: Back button or spacer */}
        <div className="w-8">
          {showBack && (
            <button
              onClick={() => window.history.back()}
              className="flex items-center justify-center w-8 h-8 rounded-full text-white/80 hover:bg-white/10 active:bg-white/20 transition-colors"
            >
              <ArrowLeft size={20} />
            </button>
          )}
        </div>

        {/* Center: Title + Subtitle */}
        <div className="flex-1 text-center px-2">
          <h1 className="text-white font-bold text-base leading-tight tracking-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="text-white/60 text-xs mt-0.5 leading-none">{subtitle}</p>
          )}
        </div>

        {/* Right: Custom content or spacer */}
        <div className="w-8 flex items-center justify-end">
          {rightContent || null}
        </div>
      </div>
    </header>
  )
}
