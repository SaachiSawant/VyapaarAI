# Vyapaar AI — Paytm for Business Copilot

> Voice-first AI copilot for Indian kirana merchants. 48-hour hackathon MVP.

## Architecture

```
vyapaar-ai/
├── backend/          # FastAPI + SQLite + LangGraph agent
└── frontend/         # React + Vite + Tailwind CSS
```

## Quick Start

### 1. Backend
```bash
cd backend
pip install -r requirements.txt
cp .env.example .env        # Add your GEMINI_API_KEY
python seed_data.py          # Seed the SQLite database
uvicorn main:app --reload    # Starts on http://localhost:8000
```

### 2. Frontend
```bash
cd frontend
pnpm install
pnpm dev                     # Starts on http://localhost:5173
```

## Stack

| Layer | Tech |
|-------|------|
| Backend | FastAPI, SQLAlchemy, SQLite |
| AI Agent | LangGraph, Gemini 1.5 Flash |
| Analytics | pandas, scikit-learn |
| PDF | ReportLab |
| WhatsApp | Twilio Sandbox |
| Frontend | React 18, Vite, Tailwind CSS |
| Icons | Lucide React |
| Fonts | Plus Jakarta Sans, JetBrains Mono |

## Screens

| Screen | Route | Description |
|--------|-------|-------------|
| Home | `/` | Revenue dashboard, AI insights |
| Morning Digest | `/digest` | Hindi voice briefing, stats |
| AI Actions | `/actions` | Human-in-the-loop approvals |
| Credit | `/credit` | Loan readiness + PDF download |
| Audit Log | `/audit` | PII masking demo + action trail |

## API Endpoints

```
GET  /api/transactions/summary   Daily revenue summary
GET  /api/transactions/hourly    Hourly breakdown
GET  /api/inventory              All inventory
GET  /api/inventory/alerts       Low stock + near-expiry alerts
POST /api/campaigns/launch       Launch offer campaign
POST /api/whatsapp/send          Send supplier WhatsApp
POST /api/agent/analyze          Run LangGraph sense→reason→act
POST /api/agent/confirm          Confirm + execute proposed action
GET  /api/credit/score           Credit readiness report
GET  /api/credit/pdf             Download lender-ready PDF
GET  /api/audit                  Audit log (PII masked)
```

## Guardrails

- **PII Masking**: All customer identifiers masked before LLM calls
- **Human-in-the-loop**: `interrupt_before=["verify_node"]` in LangGraph
- **Audit Trail**: Every proposed + confirmed action logged to DB

## Demo Storyline

Pre-seeded scenario for live demo:
- 🥛 Milk (48 units) expiring at 6 PM today
- 📉 Sales dip detected: 4–7 PM pattern
- 📦 Amul Milk low stock (12 units, needs reorder)
- 💰 Revenue ₹12,847 (+12% vs last Friday)
- 📄 Credit score: 78/100, loan limit ₹3,50,000
