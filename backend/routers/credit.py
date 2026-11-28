"""
routers/credit.py — Credit score and PDF report endpoints for Vyapaar AI API.
"""

from __future__ import annotations

import os
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from analytics.anomaly import AnalyticsService
from database import Transaction, get_db
from models import CreditChecklistItem, CreditReport, MonthlyCashFlow

router = APIRouter(tags=["Credit"])


def _grade_from_score(score: int) -> str:
    if score >= 80:
        return "A"
    if score >= 60:
        return "B"
    if score >= 40:
        return "C"
    return "D"


def _loan_limit_from_score(score: int, avg_daily: float) -> float:
    """Estimate loan limit: score multiplier × avg daily revenue × 90 days."""
    multiplier = score / 100 * 2.5  # up to 2.5× of 90-day revenue
    return round(avg_daily * 90 * multiplier, -3)  # round to nearest ₹1000


@router.get("/credit/score", response_model=CreditReport)
def get_credit_score(db: Session = Depends(get_db)) -> CreditReport:
    """Return a full CreditReport including score, grade, loan limit, and checklist."""
    now = datetime.now()
    cutoff_90 = now - timedelta(days=90)

    txns = (
        db.query(Transaction)
        .filter(Transaction.timestamp >= cutoff_90)
        .all()
    )

    # Compute fundamentals
    score = AnalyticsService.get_credit_score(db)
    cash_flow_raw = AnalyticsService.get_cash_flow_monthly(db)

    total_90d = sum(t.amount for t in txns)
    days_active = len({t.timestamp.strftime("%Y-%m-%d") for t in txns})
    avg_daily = total_90d / max(days_active, 1)

    upi_count = sum(1 for t in txns if t.payment_mode == "UPI")
    upi_ratio = upi_count / max(len(txns), 1)

    # Consistency: coefficient of variation of daily revenue
    daily: dict[str, float] = {}
    for t in txns:
        dk = t.timestamp.strftime("%Y-%m-%d")
        daily[dk] = daily.get(dk, 0.0) + t.amount
    revs = list(daily.values())

    import statistics
    consistency = 1.0 - min(
        (statistics.stdev(revs) / statistics.mean(revs)) if len(revs) > 1 and statistics.mean(revs) > 0 else 1.0,
        1.0,
    )

    grade      = _grade_from_score(score)
    loan_limit = _loan_limit_from_score(score, avg_daily)

    # Checklist
    checklist = [
        CreditChecklistItem(
            label   = "90-day transaction history",
            passed  = days_active >= 60,
            detail  = f"{days_active} active trading days in last 90 days",
        ),
        CreditChecklistItem(
            label   = "UPI payment ratio ≥ 70%",
            passed  = upi_ratio >= 0.70,
            detail  = f"{upi_ratio * 100:.0f}% of transactions via UPI",
        ),
        CreditChecklistItem(
            label   = "Average daily revenue ≥ ₹1,000",
            passed  = avg_daily >= 1000,
            detail  = f"₹{avg_daily:,.0f} average daily revenue",
        ),
        CreditChecklistItem(
            label   = "Revenue consistency (CV < 0.5)",
            passed  = consistency >= 0.5,
            detail  = f"Consistency score: {consistency:.2f}",
        ),
        CreditChecklistItem(
            label   = "Total 90-day revenue ≥ ₹1,00,000",
            passed  = total_90d >= 100_000,
            detail  = f"₹{total_90d:,.0f} total revenue in 90 days",
        ),
    ]

    cash_flow = [
        MonthlyCashFlow(
            month        = m["month"],
            revenue      = m["revenue"],
            transactions = m["transactions"],
            avg_daily    = m["avg_daily"],
        )
        for m in cash_flow_raw
    ]

    return CreditReport(
        score              = score,
        grade              = grade,
        loan_limit         = loan_limit,
        checklist          = checklist,
        cash_flow          = cash_flow,
        total_90d_revenue  = round(total_90d, 2),
        avg_daily_revenue  = round(avg_daily, 2),
        consistency_score  = round(consistency, 4),
        generated_at       = now,
    )


@router.get("/credit/pdf")
def download_credit_pdf(db: Session = Depends(get_db)) -> FileResponse:
    """Generate and stream a lender-ready cash-flow PDF for download."""
    from agent.tools import generate_credit_file_tool

    try:
        result = generate_credit_file_tool(db, period_days=90)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"PDF generation failed: {exc}") from exc

    file_path = result.get("file_path", "")
    if not file_path or not os.path.exists(file_path):
        raise HTTPException(status_code=500, detail="Generated PDF not found on disk")

    return FileResponse(
        path         = file_path,
        media_type   = "application/pdf",
        filename     = "vyapaar_cashflow.pdf",
    )
