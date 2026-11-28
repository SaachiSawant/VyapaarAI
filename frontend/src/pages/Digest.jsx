import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Info, Share2, Zap, TrendingUp, Users, AlertTriangle, MessageSquare, Send } from 'lucide-react'
import NavBar from '../components/NavBar'
import AudioPlayer from '../components/AudioPlayer'
import StatChip from '../components/StatChip'
import {
  getTransactionSummary,
  getMorningDigest,
  askCopilot,
  normalizeSummary,
  mockData,
} from '../api/client'
import { useToast } from '../App'

const DEFAULT_HINDI =
  'नमस्ते रमेश भाई! आज आपकी बिक्री ₹12,847 रही — पिछले शुक्रवार से 12% ज़्यादा। 214 ग्राहकों ने आज खरीदारी की। दूध की 48 यूनिट शाम 6 बजे expire होंगी — 15% की छूट वाला ऑफर लॉन्च करें? आपकी credit readiness 78/100 है।'

const DEFAULT_ENGLISH =
  "Good morning, Ramesh bhai! Today's revenue is ₹12,847 — 12% above last Friday. 214 customers shopped today. 48 units of milk expire at 6 PM — launch a 15% discount offer? Your credit readiness score is 78/100."

export default function Digest() {
  const [summary, setSummary] = useState(mockData.transactionSummary)
  const [hindiText, setHindiText] = useState(DEFAULT_HINDI)
  const [englishText, setEnglishText] = useState(DEFAULT_ENGLISH)
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState(null)
  const [asking, setAsking] = useState(false)
  const toastCtx = useToast()

  useEffect(() => {
    getTransactionSummary()
      .then((res) => setSummary(normalizeSummary(res.data)))
      .catch(() => {})

    getMorningDigest()
      .then((res) => {
        if (res.data?.hindi_transcript) setHindiText(res.data.hindi_transcript)
        if (res.data?.english_transcript) setEnglishText(res.data.english_transcript)
      })
      .catch(() => {})
  }, [])

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Vyapaar AI Morning Digest', text: hindiText })
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(hindiText)
        toastCtx?.showToast({ message: 'Digest copied to clipboard!' })
      }
    } catch {
      // ignore cancel
    }
  }

  const handleAsk = async (e) => {
    e.preventDefault()
    if (!question.trim()) return
    setAsking(true)
    try {
      const res = await askCopilot(question.trim())
      setAnswer(res.data)
    } catch {
      setAnswer({
        source_title: 'Vyapaar AI Policy Guide',
        answer: 'UPI QR payments settle at 0% MDR, and working capital loans up to ₹3,50,000 require 60+ active days and a 90-day cashflow statement.',
      })
    } finally {
      setAsking(false)
    }
  }

  return (
    <div className="min-h-screen bg-surface pb-20">
      <NavBar title="Morning Digest" subtitle="Audio briefing · Today" showBack />

      <div className="px-4 py-4 space-y-4">
        {/* Audio Player */}
        <AudioPlayer
          src={null}
          transcript={englishText}
          transcriptHindi={hindiText}
        />

        {/* Stat chips row */}
        <div className="grid grid-cols-3 gap-2.5">
          <StatChip
            icon={TrendingUp}
            label="Revenue"
            value={`₹${(summary.revenue ?? 12847).toLocaleString('en-IN')}`}
            delta={summary.change ?? '+12%'}
            deltaType="up"
          />
          <StatChip
            icon={Users}
            label="Customers"
            value={summary.customers ?? 214}
            delta={summary.customerChange ?? '+8%'}
            deltaType="up"
          />
          <StatChip
            icon={AlertTriangle}
            label="Alerts"
            value={summary.alerts ?? 3}
            delta="Today"
            deltaType="warn"
          />
        </div>

        {/* Policy & GST RAG Copilot */}
        <div className="bg-white rounded-xl shadow-card p-3.5 space-y-2.5">
          <div className="flex items-center gap-2">
            <MessageSquare size={15} style={{ color: '#002970' }} />
            <p className="text-xs font-bold uppercase tracking-wider text-gray-600">
              Ask Vyapaar Copilot (GST &amp; Loan Docs)
            </p>
          </div>
          <form onSubmit={handleAsk} className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g. GST-3B or loan eligibility?"
              className="flex-1 text-xs border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:border-navy"
            />
            <button
              type="submit"
              disabled={asking}
              className="px-3 py-2 rounded-lg text-white text-xs font-bold flex items-center gap-1 disabled:opacity-50"
              style={{ backgroundColor: '#002970' }}
            >
              <Send size={13} />
            </button>
          </form>
          {answer && (
            <div className="bg-blue-50 rounded-lg p-2.5 text-xs text-gray-700 space-y-1">
              <p className="font-bold text-navy" style={{ color: '#002970' }}>{answer.source_title}</p>
              <p className="leading-relaxed">{answer.answer}</p>
            </div>
          )}
        </div>

        {/* Offline cache notice */}
        <div className="flex items-start gap-2.5 bg-blue-50 border border-blue-100 rounded-xl px-3.5 py-3">
          <Info size={15} className="text-blue-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-blue-700">Offline audio ready · Cached fallback</p>
            <p className="text-xs text-blue-500 mt-0.5">
              Works seamlessly even on low-connectivity shop counters
            </p>
          </div>
        </div>

        {/* CTA: View Actions */}
        <Link
          to="/actions"
          className="flex items-center justify-center gap-2 w-full text-white font-bold text-sm rounded-xl py-3.5 shadow-sm active:scale-95 transition-transform"
          style={{ backgroundColor: '#002970' }}
        >
          <Zap size={16} />
          View Today's Actions →
        </Link>

        {/* Ghost share button */}
        <button
          onClick={handleShare}
          className="flex items-center justify-center gap-2 w-full font-bold text-sm rounded-xl py-3 border border-gray-200 text-gray-600 bg-white hover:bg-gray-50 active:scale-95 transition-transform"
        >
          <Share2 size={15} />
          Share Digest
        </button>
      </div>
    </div>
  )
}
