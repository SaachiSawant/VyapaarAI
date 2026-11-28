"""
routers/transactions.py — Transaction endpoints for Vyapaar AI API.
"""

from __future__ import annotations

import random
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


@router.post("/transactions/simulate", response_model=TransactionOut, status_code=201)
def simulate_qr_payment(db: Session = Depends(get_db)) -> TransactionOut:
    """Insert a realistic live Paytm QR UPI transaction for real-time demo polling."""
    sample_items = [
        ("AMUL_MILK_500", "Amul Milk 500ml", 32.0),
        ("PARLE_G_80", "Parle-G 80g", 12.0),
        ("SURF_EXCEL_1K", "Surf Excel 1Kg", 185.0),
        ("MAGGI_70", "Maggi 70g", 15.0),
        ("HALDIRAM_200", "Haldiram Bhujia 200g", 60.0),
        ("COLGATE_200", "Colgate 200g", 85.0),
    ]
    sku, name, unit_price = random.choice(sample_items)
    qty = random.randint(1, 4)
    txn = Transaction(
        timestamp=datetime.now(),
        amount=round(unit_price * qty, 2),
        customer_id=f"CUST_{random.randint(1000, 9999)}",
        item_sku=sku,
        item_name=name,
        quantity=qty,
        payment_mode="UPI",
        settled=True,
    )
    db.add(txn)
    db.commit()
    db.refresh(txn)
    return txn  # type: ignore[return-value]
