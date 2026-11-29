"""
main.py — FastAPI application entry-point for Vyapaar AI backend.

Start the server:
    uvicorn main:app --reload --port 8000
"""

from __future__ import annotations

from contextlib import asynccontextmanager
from typing import AsyncGenerator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import SessionLocal, Transaction, create_tables
from routers import agent, audit, campaigns, credit, inventory, khata, rag, settlements, stock_ops, transactions, voice, whatsapp


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Create all DB tables on startup and seed initial data if empty."""
    create_tables()
    db = SessionLocal()
    try:
        is_empty = db.query(Transaction).count() == 0
    finally:
        db.close()
    if is_empty:
        from seed_data import main as seed_main
        seed_main()
    yield


app = FastAPI(
    title       = "Vyapaar AI Backend",
    description = (
        "Voice-first AI copilot for Indian kirana merchants built on Paytm for Business. "
        "Provides sales analytics, inventory alerts, campaign management, credit scoring, "
        "and a human-in-the-loop AI agent powered by Google Gemini."
    ),
    version     = "1.0.0",
    lifespan    = lifespan,
)

# ---------------------------------------------------------------------------
# CORS — allow all origins for MVP / local development
# ---------------------------------------------------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins     = ["*"],
    allow_credentials = True,
    allow_methods     = ["*"],
    allow_headers     = ["*"],
)

# ---------------------------------------------------------------------------
# Routers
# ---------------------------------------------------------------------------
app.include_router(transactions.router, prefix="/api")
app.include_router(inventory.router,    prefix="/api")
app.include_router(campaigns.router,    prefix="/api")
app.include_router(whatsapp.router,     prefix="/api")
app.include_router(agent.router,        prefix="/api")
app.include_router(credit.router,       prefix="/api")
app.include_router(audit.router,        prefix="/api")
app.include_router(voice.router,        prefix="/api")
app.include_router(rag.router,          prefix="/api")
app.include_router(settlements.router,  prefix="/api")
app.include_router(khata.router,        prefix="/api")
app.include_router(stock_ops.router,    prefix="/api")


# ---------------------------------------------------------------------------
# Health checks
# ---------------------------------------------------------------------------

@app.get("/", tags=["Health"])
def root() -> dict:
    """Root endpoint — basic service identity."""
    return {"status": "ok", "app": "Vyapaar AI", "version": "1.0.0"}


@app.get("/health", tags=["Health"])
def health() -> dict:
    """Health check endpoint for load balancer / uptime monitoring."""
    return {"status": "healthy"}
