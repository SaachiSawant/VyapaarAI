"""
analytics/anomaly.py — Pandas-based analytics service for Vyapaar AI.

All public methods accept a SQLAlchemy Session and return plain Python
dicts / lists so they are easy to serialise and test.
"""

from __future__ import annotations

import statistics
from collections import defaultdict
from datetime import datetime, timedelta
from typing import Any

from sqlalchemy.orm import Session

try:
    import pandas as pd
except (ImportError, OSError):
    pd = None  # Pure-Python fallback when pandas C-extensions are unavailable

from database import InventoryItem, Transaction


class AnalyticsService:
    """Stateless analytics helpers — all methods are static/class-methods."""

    # ------------------------------------------------------------------
    # Daily summary
    # ------------------------------------------------------------------

    @staticmethod
    def get_daily_summary(db: Session) -> dict[str, Any]:
        """Return today's key metrics vs same weekday last week."""
        now = datetime.now()
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        today_end   = today_start + timedelta(days=1)

        last_week_start = today_start - timedelta(days=7)
        last_week_end   = last_week_start + timedelta(days=1)

        def _query_range(start: datetime, end: datetime) -> list[Transaction]:
            return (
                db.query(Transaction)
                .filter(Transaction.timestamp >= start, Transaction.timestamp < end)
                .all()
            )

        today_txns    = _query_range(today_start, today_end)
        lw_txns       = _query_range(last_week_start, last_week_end)

        today_rev  = sum(t.amount for t in today_txns)
        lw_rev     = sum(t.amount for t in lw_txns)
        change_pct = round(((today_rev - lw_rev) / lw_rev * 100) if lw_rev else 0.0, 2)

        # Top SKU by revenue today
        if today_txns:
            sku_totals: dict[tuple[str, str], float] = defaultdict(float)
            for t in today_txns:
                sku_totals[(t.item_sku, t.item_name)] += t.amount
            (top_sku, top_sku_name), top_sku_rev = max(sku_totals.items(), key=lambda x: x[1])
        else:
            top_sku = top_sku_name = "N/A"
            top_sku_rev = 0.0

        customers = len({t.customer_id for t in today_txns})

        alerts = []
        # Revenue dip alert
        if change_pct < -20:
            alerts.append(f"⚠️ Revenue is {abs(change_pct):.0f}% lower than last {now.strftime('%A')}")

        # Slow hours alert
        slow = AnalyticsService.get_slow_hours(db)
        if slow:
            hours_str = ", ".join(f"{h}:00" for h in slow[:3])
            alerts.append(f"🕐 Slow hours today: {hours_str}")

        return {
            "date": today_start.strftime("%Y-%m-%d"),
            "revenue": round(today_rev, 2),
            "revenue_last_week_same_day": round(lw_rev, 2),
            "revenue_change_pct": change_pct,
            "customers": customers,
            "transaction_count": len(today_txns),
            "top_sku": top_sku,
            "top_sku_name": top_sku_name,
            "top_sku_revenue": round(top_sku_rev, 2),
            "slow_hours": slow,
            "alerts": alerts,
        }

    # ------------------------------------------------------------------
    # Anomalies (inventory)
    # ------------------------------------------------------------------

    @staticmethod
    def get_anomalies(db: Session) -> list[dict[str, Any]]:
        """Return inventory items that are low on stock or near expiry (24 h)."""
        anomalies: list[dict[str, Any]] = []
        now = datetime.now()
        threshold_24h = now + timedelta(hours=24)

        items = db.query(InventoryItem).all()
        for item in items:
            if item.stock_qty == 0:
                anomalies.append({
                    "sku": item.sku,
                    "name": item.name,
                    "alert_type": "out_of_stock",
                    "current_stock": item.stock_qty,
                    "reorder_level": item.reorder_level,
                    "expiry_date": item.expiry_date.isoformat() if item.expiry_date else None,
                    "supplier_name": item.supplier_name,
                    "supplier_phone": item.supplier_phone,
                    "message": f"{item.name} is OUT OF STOCK. Reorder immediately.",
                })
            elif item.stock_qty < item.reorder_level:
                anomalies.append({
                    "sku": item.sku,
                    "name": item.name,
                    "alert_type": "low_stock",
                    "current_stock": item.stock_qty,
                    "reorder_level": item.reorder_level,
                    "expiry_date": item.expiry_date.isoformat() if item.expiry_date else None,
                    "supplier_name": item.supplier_name,
                    "supplier_phone": item.supplier_phone,
                    "message": (
                        f"{item.name} stock is low ({item.stock_qty} left, "
                        f"reorder at {item.reorder_level})."
                    ),
                })
            if item.expiry_date and item.expiry_date <= threshold_24h:
                anomalies.append({
                    "sku": item.sku,
                    "name": item.name,
                    "alert_type": "near_expiry",
                    "current_stock": item.stock_qty,
                    "reorder_level": item.reorder_level,
                    "expiry_date": item.expiry_date.isoformat() if item.expiry_date else None,
                    "supplier_name": item.supplier_name,
                    "supplier_phone": item.supplier_phone,
                    "message": (
                        f"{item.name} expires at "
                        f"{item.expiry_date.strftime('%d %b %Y %H:%M')}. "
                        f"Stock remaining: {item.stock_qty}."
                    ),
                })
        return anomalies

    # ------------------------------------------------------------------
    # Slow hours
    # ------------------------------------------------------------------

    @staticmethod
    def get_slow_hours(db: Session) -> list[int]:
        """Return hours (0-23) that have below-average transaction count today."""
        now = datetime.now()
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        today_end   = today_start + timedelta(days=1)

        txns = (
            db.query(Transaction)
            .filter(Transaction.timestamp >= today_start, Transaction.timestamp < today_end)
            .all()
        )
        if not txns:
            return []

        hourly: dict[int, int] = {}
        for t in txns:
            h = t.timestamp.hour
            hourly[h] = hourly.get(h, 0) + 1

        if not hourly:
            return []

        avg = sum(hourly.values()) / len(hourly)
        slow = sorted([h for h, cnt in hourly.items() if cnt < avg * 0.5])
        return slow

    # ------------------------------------------------------------------
    # Monthly cash flow
    # ------------------------------------------------------------------

    @staticmethod
    def get_cash_flow_monthly(db: Session) -> list[dict[str, Any]]:
        """Return last 3 calendar months' revenue totals."""
        now = datetime.now()
        three_months_ago = now - timedelta(days=92)

        txns = (
            db.query(Transaction)
            .filter(Transaction.timestamp >= three_months_ago)
            .all()
        )
        if not txns:
            return []

        monthly: dict[str, dict[str, Any]] = {}
        for t in txns:
            m_sort = t.timestamp.strftime("%Y-%m")
            m_label = t.timestamp.strftime("%b %Y")
            if m_sort not in monthly:
                monthly[m_sort] = {"month": m_label, "revenue": 0.0, "transactions": 0, "days": set()}
            monthly[m_sort]["revenue"] += t.amount
            monthly[m_sort]["transactions"] += 1
            monthly[m_sort]["days"].add(t.timestamp.strftime("%Y-%m-%d"))

        result = []
        for m_sort in sorted(monthly.keys()):
            g = monthly[m_sort]
            total = float(g["revenue"])
            avg_d = round(total / max(len(g["days"]), 1), 2)
            result.append({
                "month": g["month"],
                "revenue": round(total, 2),
                "transactions": int(g["transactions"]),
                "avg_daily": avg_d,
            })

        return result[-3:]  # last 3 months only

    # ------------------------------------------------------------------
    # Credit score
    # ------------------------------------------------------------------

    @staticmethod
    def get_credit_score(db: Session) -> int:
        """
        Compute a 0-100 credit score based on:
        - Revenue consistency (std dev of daily revenue)
        - Number of active trading days in last 90 days
        - Average daily revenue
        - UPI payment ratio
        """
        now = datetime.now()
        ninety_days_ago = now - timedelta(days=90)

        txns = (
            db.query(Transaction)
            .filter(Transaction.timestamp >= ninety_days_ago)
            .all()
        )
        if not txns:
            return 0

        # Daily revenue
        daily: dict[str, float] = {}
        upi_count = 0
        for t in txns:
            day_key = t.timestamp.strftime("%Y-%m-%d")
            daily[day_key] = daily.get(day_key, 0.0) + t.amount
            if t.payment_mode == "UPI":
                upi_count += 1

        revenues = list(daily.values())
        active_days = len(revenues)
        avg_daily   = statistics.mean(revenues) if revenues else 0
        std_dev     = statistics.stdev(revenues) if len(revenues) > 1 else 0
        cv          = (std_dev / avg_daily) if avg_daily > 0 else 1.0  # coefficient of variation

        # Scoring sub-components (0-25 each)
        # 1. Active days (target ≥ 85 of 90)
        days_score = min(25, int(active_days / 90 * 25))
        # 2. Consistency: lower CV = better
        consistency_score = max(0, int(25 * (1 - min(cv, 1.0))))
        # 3. Average daily revenue: ₹2000+ = full marks
        rev_score = min(25, int(avg_daily / 2000 * 25))
        # 4. UPI ratio: 70%+ = full marks
        upi_ratio = upi_count / len(txns)
        upi_score = min(25, int(upi_ratio / 0.7 * 25))

        total = days_score + consistency_score + rev_score + upi_score
        return min(100, total)
