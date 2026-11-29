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

from database import InventoryItem, PaymentException, Settlement, StockLedgerEvent, Transaction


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

    # ------------------------------------------------------------------
    # Unified Real-Time + Multi-Month / Multi-Year Intelligence
    # Grounded strictly in Paytm Transactions + Voice/Parchi Stock Ledger
    # ------------------------------------------------------------------

    @staticmethod
    def get_performance_intelligence(db: Session) -> dict[str, Any]:
        """
        Compute 'What is working vs. What is NOT working' across real-time today
        and multi-month / multi-year history from Paytm transactions + StockLedgerEvents.
        """
        now = datetime.now()
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        yest_start = today_start - timedelta(days=1)

        all_txns = db.query(Transaction).order_by(Transaction.timestamp.asc()).all()
        items = db.query(InventoryItem).order_by(InventoryItem.name.asc()).all()
        ledger_events = db.query(StockLedgerEvent).all()
        exceptions = db.query(PaymentException).all()

        today_txns = [t for t in all_txns if t.timestamp >= today_start]
        yest_txns = [t for t in all_txns if yest_start <= t.timestamp < today_start]
        today_rev = round(sum(t.amount for t in today_txns), 2)
        yest_rev = round(sum(t.amount for t in yest_txns), 2)

        # Peak and slow hours today
        hourly_rev: dict[int, float] = {}
        for t in today_txns:
            h = t.timestamp.hour
            hourly_rev[h] = hourly_rev.get(h, 0.0) + t.amount
        peak_h = max(hourly_rev.items(), key=lambda x: x[1])[0] if hourly_rev else 9
        slow_hours = AnalyticsService.get_slow_hours(db)
        slow_label = (
            ", ".join(f"{h}:00" for h in slow_hours[:2])
            if slow_hours
            else "16:00–17:00"
        )

        # SKU revenue & unit aggregation over all stored transactions
        sku_rev: dict[str, float] = defaultdict(float)
        sku_units: dict[str, int] = defaultdict(int)
        for t in all_txns:
            sku_rev[t.item_sku] += t.amount
            sku_units[t.item_sku] += t.quantity

        # Perishable / Vital SKU status classification
        perf_rows: list[dict[str, Any]] = []
        threshold_48h = now + timedelta(hours=48)
        for item in items:
            rev_w = round(sku_rev.get(item.sku, 0.0), 2)
            units_w = int(sku_units.get(item.sku, 0))
            is_expiring = bool(item.expiry_date and item.expiry_date <= threshold_48h and item.stock_qty > 0)
            is_low = item.stock_qty < item.reorder_level
            if is_expiring:
                tag = "slow_or_expiry"
            elif is_low:
                tag = "low_stock"
            else:
                tag = "working"
            perf_rows.append({
                "sku": item.sku,
                "name": item.name,
                "category": item.category,
                "sold_today": item.sold_today,
                "revenue_window": rev_w,
                "units_window": units_w,
                "stock_qty": item.stock_qty,
                "opening_qty": item.opening_qty,
                "parchi_in_qty": item.parchi_in_qty,
                "data_source": item.data_source or "parchi_ocr",
                "status_tag": tag,
            })

        whats_working = sorted(
            [r for r in perf_rows if r["status_tag"] == "working"],
            key=lambda r: (r["sold_today"], r["revenue_window"]),
            reverse=True,
        )[:4]
        whats_not_working = sorted(
            [r for r in perf_rows if r["status_tag"] != "working"],
            key=lambda r: (0 if r["status_tag"] == "slow_or_expiry" else 1, -r["stock_qty"]),
        )[:4]

        # Multi-month & Multi-year aggregation strictly from Transactions + StockLedgerEvent
        parchi_by_month: dict[str, int] = defaultdict(int)
        parchi_by_year: dict[str, int] = defaultdict(int)
        for ev in ledger_events:
            if ev.event_type == "parchi_in":
                parchi_by_month[ev.created_at.strftime("%Y-%m")] += ev.qty_delta
                parchi_by_year[ev.created_at.strftime("%Y")] += ev.qty_delta

        def _agg_periods(fmt_key: str, fmt_label: str, parchi_map: dict[str, int]) -> list[dict[str, Any]]:
            buckets: dict[str, dict[str, Any]] = {}
            for t in all_txns:
                key = t.timestamp.strftime(fmt_key)
                lbl = t.timestamp.strftime(fmt_label)
                if key not in buckets:
                    buckets[key] = {
                        "period": lbl,
                        "revenue": 0.0,
                        "transactions": 0,
                        "upi_count": 0,
                        "sku_rev": defaultdict(float),
                    }
                b = buckets[key]
                b["revenue"] += t.amount
                b["transactions"] += 1
                if "UPI" in (t.payment_mode or "").upper():
                    b["upi_count"] += 1
                b["sku_rev"][t.item_name] += t.amount
            out = []
            for key in sorted(buckets.keys()):
                b = buckets[key]
                top_name = max(b["sku_rev"].items(), key=lambda x: x[1])[0] if b["sku_rev"] else "Paytm QR"
                out.append({
                    "period": b["period"],
                    "revenue": round(b["revenue"], 2),
                    "transactions": b["transactions"],
                    "upi_share_pct": round(b["upi_count"] / max(b["transactions"], 1) * 100, 1),
                    "parchi_in_units": int(parchi_map.get(key, 0)),
                    "top_sku_name": top_name,
                })
            return out

        monthly_trends = _agg_periods("%Y-%m", "%b %Y", parchi_by_month)[-12:]
        yearly_trends = _agg_periods("%Y", "%Y", parchi_by_year)[-5:]

        # Build 4 strictly data-sourced insight cards (no ungrounded forecasts!)
        top_win = whats_working[0] if whats_working else (perf_rows[0] if perf_rows else None)
        top_risk = whats_not_working[0] if whats_not_working else None
        failed_amt = sum(e.amount for e in exceptions if e.status != "ticket_submitted")
        latest_m = monthly_trends[-1] if monthly_trends else None
        prev_m = monthly_trends[-2] if len(monthly_trends) >= 2 else None
        m_growth = (
            round(((latest_m["revenue"] - prev_m["revenue"]) / prev_m["revenue"]) * 100, 1)
            if latest_m and prev_m and prev_m["revenue"] > 0
            else 0.0
        )

        insights = []
        if top_win:
            insights.append({
                "id": "working_sku",
                "tone": "success",
                "title_hi": f"क्या चल रहा है · {top_win['name']}",
                "title_en": f"Working · {top_win['name']}",
                "body_hi": f"आज {top_win['sold_today']} बिके · कुल ₹{top_win['revenue_window']:,.0f} (पीक {peak_h}:00)",
                "body_en": f"{top_win['sold_today']} sold today · ₹{top_win['revenue_window']:,.0f} total (Peak {peak_h}:00)",
                "source_tag": f"Source: {top_win['data_source']} + Paytm",
            })
        if top_risk:
            insights.append({
                "id": "not_working",
                "tone": "warning",
                "title_hi": f"ध्यान दें · {top_risk['name']}",
                "title_en": f"Needs Action · {top_risk['name']}",
                "body_hi": f"{top_risk['stock_qty']} बचे (पर्ची {top_risk['parchi_in_qty']} में से) · धीमा समय {slow_label}",
                "body_en": f"{top_risk['stock_qty']} left (from {top_risk['parchi_in_qty']} parchi) · slow {slow_label}",
                "source_tag": f"Source: {top_risk['data_source']}",
            })
        if latest_m:
            insights.append({
                "id": "multi_month",
                "tone": "accent",
                "title_hi": f"{latest_m['period']} ट्रेंड ({'+' if m_growth >= 0 else ''}{m_growth}%)",
                "title_en": f"{latest_m['period']} Trend ({'+' if m_growth >= 0 else ''}{m_growth}%)",
                "body_hi": f"₹{latest_m['revenue']:,.0f} · {latest_m['upi_share_pct']}% UPI · टॉप: {latest_m['top_sku_name']}",
                "body_en": f"₹{latest_m['revenue']:,.0f} · {latest_m['upi_share_pct']}% UPI · Top: {latest_m['top_sku_name']}",
                "source_tag": f"Source: {len(monthly_trends)}m Paytm Ledger",
            })
        insights.append({
            "id": "exceptions_drag",
            "tone": "violet",
            "title_hi": f"अटका/फेल पैसा · ₹{failed_amt:,.0f}",
            "title_en": f"Failed/Dispute Watch · ₹{failed_amt:,.0f}",
            "body_hi": f"{len(exceptions)} लेन-देन जाँचे गए — 1-टैप में समझाया या टिकट तैयार",
            "body_en": f"{len(exceptions)} flagged txns — explained or ticket drafted",
            "source_tag": "Source: Paytm CSV/Webhook",
        })

        # Tracked vital perishables list (prioritize live Parchi/Voice/Closing SKUs and expiring perishables)
        vital_cats = {"Dairy", "Bakery", "Bread", "Eggs", "Beverages", "Biscuits", "Snacks"}
        live_sources = {"parchi_ocr", "closing_sync", "voice_bill"}
        vital_candidates = [i for i in items if i.category in vital_cats or i.data_source in live_sources]
        vital_candidates.sort(
            key=lambda i: (
                0 if i.data_source in live_sources else 1,
                i.expiry_date or datetime.max,
                i.name,
            )
        )
        vital_items = vital_candidates[:16]

        return {
            "generated_at": now,
            "data_streams": ["Paytm CSV / PG Webhook / Ledger", "Parchi OCR + Voice Bill + 9:30 PM Closing Sync"],
            "today_revenue": today_rev,
            "yesterday_revenue": yest_rev,
            "peak_hour_label": f"{peak_h}:00",
            "slow_hour_label": slow_label,
            "whats_working": whats_working,
            "whats_not_working": whats_not_working,
            "monthly_trends": monthly_trends,
            "yearly_trends": yearly_trends,
            "insights": insights,
            "tracked_perishables": vital_items,
        }
