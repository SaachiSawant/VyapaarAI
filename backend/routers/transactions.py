"""
routers/transactions.py — Transaction endpoints for Vyapaar AI API.
"""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import List

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from database import Transaction, get_db
from models import DailySummary, HourlyRevenue, TransactionOut
from analytics.anomaly import AnalyticsService

router = APIRouter(tags=["Transactions"])


@router.get("/transactions", response_model=List[TransactionOut])
def get_transactions(
    days: int = Query(default=7, ge=1, le=365, description="Number of past days to fetch"),
    db: Session = Depends(get_db),
) -> List[TransactionOut]:
    """Return all transactions from the last *days* days, newest first."""
    cutoff = datetime.now() - timedelta(days=days)
    rows = (
        db.query(Transaction)
        .filter(Transaction.timestamp >= cutoff)
        .order_by(Transaction.timestamp.desc())
        .all()
    )
    return rows  # type: ignore[return-value]


@router.get("/transactions/summary", response_model=DailySummary)
def get_summary(db: Session = Depends(get_db)) -> DailySummary:
    """Return today's sales summary with week-over-week comparison."""
    data = AnalyticsService.get_daily_summary(db)
    return DailySummary(**data)


@router.get("/transactions/hourly", response_model=List[HourlyRevenue])
def get_hourly(db: Session = Depends(get_db)) -> List[HourlyRevenue]:
    """Return hourly revenue breakdown for today (all 24 hours)."""
    today_start = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
    today_end   = today_start + timedelta(days=1)

    rows = (
        db.query(Transaction)
        .filter(Transaction.timestamp >= today_start, Transaction.timestamp < today_end)
        .all()
    )

    hourly: dict[int, dict] = {h: {"revenue": 0.0, "transaction_count": 0} for h in range(24)}
    for t in rows:
        h = t.timestamp.hour
        hourly[h]["revenue"]           += t.amount
        hourly[h]["transaction_count"] += 1

    return [
        HourlyRevenue(hour=h, revenue=round(v["revenue"], 2), transaction_count=v["transaction_count"])
        for h, v in sorted(hourly.items())
    ]
