# Vyapaar AI — Paytm Merchant Business Copilot

Voice-first AI business copilot for Paytm merchants. Built as a clean full-stack monorepo combining a **React Native (Expo)** mobile + web app and a **FastAPI + LangGraph** AI backend.

## Project Structure

```
VyapaarAI/
├── apps/
│   └── mobile/                 # Expo React Native (iOS, Android & Web)
│       ├── app/
│       │   ├── _layout.tsx     # Fonts, React Query, Simulation, Splash, Modals
│       │   ├── (tabs)/
│       │   │   ├── _layout.tsx # 5-tab bar + Topbar + SettingsSheet
│       │   │   ├── index.tsx   # Today (Live revenue, QR feed, Stock glance, One Move)
│       │   │   ├── briefing.tsx# Voice Briefing (Sarvam / Expo Speech) + AI Chat
│       │   │   ├── actions.tsx # Human-in-the-loop AI Actions + Twilio WhatsApp
│       │   │   ├── money.tsx   # Credit Readiness Gauge + 90d Cashflow + PDF
│       │   │   └── trust.tsx   # PII Masking Demo + Live Audit Log + Guardrails
│       │   └── modals/
│       │       └── customer.tsx# Customer-side loop demo modal
│       ├── components/         # Reusable UI atoms & animated widgets
│       ├── constants/          # Light/Dark Colors, Typography, Spacing, Shadows, i18n
│       ├── hooks/              # Zustand store, Theme, Voice, Simulation, React Query
│       └── services/           # Axios API client with auto offline demo fallback
└── backend/                    # FastAPI + SQLite + LangGraph + Gemini + Twilio + Sarvam
    ├── main.py
    ├── database.py
    ├── models.py
    ├── seed_data.py
    ├── agent/                  # LangGraph (sense → reason → act → HITL → verify)
    ├── analytics/              # Daily summary, anomaly alerts, credit score
    ├── guardrails/             # Regex PII masking before LLM/external calls
    └── routers/                # transactions, inventory, campaigns, whatsapp, agent, credit, audit, voice, rag
```

## Quick Start

### 1. Start the Real Backend (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # Add GEMINI_API_KEY, TWILIO_*, SARVAM_API_KEY (optional)
python seed_data.py             # Seeds 60 days of UPI transactions + inventory + audit log
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### 2. Start the Expo App (Mobile + Web)

```bash
cd apps/mobile
npm install
npx expo start                  # Scan QR in Expo Go, or press 'w' for Web / 'a' for Android
```

> **Automatic Backend Detection:** If the FastAPI backend is reachable (configurable in Settings -> Backend Server URL), the app switches seamlessly to **Live Server** mode (Gemini analysis, Twilio WhatsApp, Sarvam Indic TTS, ReportLab PDF, live SQLite transactions). If offline, it runs smoothly in **Offline Demo** mode.
