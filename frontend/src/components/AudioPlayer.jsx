import React, { useRef, useState, useEffect } from 'react'
import { Play, Pause, Languages, ChevronDown, Info } from 'lucide-react'

const BAR_HEIGHTS = [32, 48, 24, 56, 40, 20, 52, 36, 60, 28, 44, 56, 32, 48, 22, 54, 38, 60, 26, 42]

const SPEEDS = ['1×', '1.5×', '2×']
const speedMap = { '1×': 1, '1.5×': 1.5, '2×': 2 }

function formatTime(secs) {
  if (!isFinite(secs) || isNaN(secs)) return '0:00'
  const m = Math.floor(secs / 60)
  const s = Math.floor(secs % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

export default function AudioPlayer({ src, transcript, transcriptHindi }) {
  const audioRef = useRef(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [speed, setSpeed] = useState('1×')
  const [language, setLanguage] = useState('hindi')
  const [expanded, setExpanded] = useState(true)
  const [duration, setDuration] = useState(47)
  const [currentTime, setCurrentTime] = useState(0)

  const isDemo = !src
  const displayTranscript = language === 'hindi' ? transcriptHindi : transcript

  // Cleanup browser speech synthesis on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  // Progress timer when playing in Web Speech / demo mode
  useEffect(() => {
    if (!isDemo || !isPlaying) return
    const timer = setInterval(() => {
      setCurrentTime((t) => {
        if (t >= duration) {
          setIsPlaying(false)
          return 0
        }
        return t + 1
      })
    }, Math.round(1000 / speedMap[speed]))
    return () => clearInterval(timer)
  }, [isDemo, isPlaying, duration, speed])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio || isDemo) return

    const onLoaded = () => setDuration(audio.duration)
    const onTimeUpdate = () => setCurrentTime(audio.currentTime)
    const onEnded = () => setIsPlaying(false)

    audio.addEventListener('loadedmetadata', onLoaded)
    audio.addEventListener('timeupdate', onTimeUpdate)
    audio.addEventListener('ended', onEnded)

    return () => {
      audio.removeEventListener('loadedmetadata', onLoaded)
      audio.removeEventListener('timeupdate', onTimeUpdate)
      audio.removeEventListener('ended', onEnded)
    }
  }, [isDemo])

  const speakBrowser = (text, lang, rate) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = lang === 'hindi' ? 'hi-IN' : 'en-IN'
    utter.rate = rate
    utter.onend = () => {
      setIsPlaying(false)
      setCurrentTime(0)
    }
    window.speechSynthesis.speak(utter)
  }

  const togglePlay = () => {
    if (isDemo) {
      if (isPlaying) {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel()
        }
        setIsPlaying(false)
      } else {
        setIsPlaying(true)
        speakBrowser(displayTranscript, language, speedMap[speed])
      }
      return
    }
    const audio = audioRef.current
    if (!audio) return
    if (isPlaying) {
      audio.pause()
    } else {
      audio.play().catch(() => {})
    }
    setIsPlaying((p) => !p)
  }

  const changeSpeed = (s) => {
    setSpeed(s)
    if (audioRef.current && !isDemo) {
      audioRef.current.playbackRate = speedMap[s]
    } else if (isDemo && isPlaying) {
      speakBrowser(displayTranscript, language, speedMap[s])
    }
  }

  const toggleLanguage = () => {
    const next = language === 'hindi' ? 'english' : 'hindi'
    setLanguage(next)
    if (isDemo && isPlaying) {
      speakBrowser(next === 'hindi' ? transcriptHindi : transcript, next, speedMap[speed])
    }
  }

  const displayTime = formatTime(currentTime)
  const displayDuration = formatTime(duration)

  return (
    <div className="bg-white rounded-xl shadow-card overflow-hidden">
      {isDemo && (
        <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 border-b border-blue-100">
          <Info size={13} className="text-blue-500 flex-shrink-0" />
          <span className="text-xs text-blue-600 font-medium">
            Voice engine ready · Tap Play for Hindi / English briefing
          </span>
        </div>
      )}

      <div className="px-4 pt-4 pb-3">
        {/* Waveform visualiser */}
        <div className="flex items-center justify-center gap-[3px] h-14 mb-4">
          {BAR_HEIGHTS.map((h, i) => (
            <div
              key={i}
              className={`rounded-full flex-shrink-0 ${isPlaying ? 'wave-bar' : ''}`}
              style={{
                width: 3,
                height: h,
                backgroundColor: '#002970',
                opacity: isPlaying ? 1 : 0.35,
              }}
            />
          ))}
        </div>

        {/* Controls row */}
        <div className="flex items-center gap-3">
          <button
            onClick={togglePlay}
            className="flex items-center gap-2 px-4 py-2 rounded-full text-white font-bold text-sm shadow-sm active:scale-95 transition-transform flex-shrink-0"
            style={{ backgroundColor: '#002970' }}
          >
            {isPlaying ? <Pause size={16} fill="white" /> : <Play size={16} fill="white" />}
            {isPlaying ? 'Pause' : 'Play'}
          </button>

          <span className="text-xs text-gray-500 font-mono tabular-nums">
            {displayTime} / {displayDuration}
          </span>

          <div className="flex-1" />

          <button
            onClick={toggleLanguage}
            className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
          >
            <Languages size={12} />
            {language === 'hindi' ? 'हिन्दी' : 'EN'}
          </button>
        </div>

        {/* Speed chips */}
        <div className="flex gap-2 mt-3">
          {SPEEDS.map((s) => (
            <button
              key={s}
              onClick={() => changeSpeed(s)}
              className={`text-xs font-bold px-3 py-1 rounded-full transition-colors ${
                speed === s
                  ? 'bg-navy text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
              style={speed === s ? { backgroundColor: '#002970' } : {}}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Transcript accordion */}
      <div className="border-t border-gray-100">
        <button
          onClick={() => setExpanded((e) => !e)}
          className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
        >
          <span>Transcript</span>
          <ChevronDown
            size={16}
            className={`text-gray-400 transition-transform ${expanded ? 'rotate-180' : ''}`}
          />
        </button>

        {expanded && (
          <div className="px-4 pb-4">
            <p
              className={`text-sm text-gray-700 leading-relaxed ${
                language === 'hindi' ? 'hindi' : ''
              }`}
            >
              {displayTranscript}
            </p>
          </div>
        )}
      </div>

      {!isDemo && <audio ref={audioRef} src={src} preload="metadata" />}
    </div>
  )
}
