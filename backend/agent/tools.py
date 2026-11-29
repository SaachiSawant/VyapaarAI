"""
agent/tools.py — LangChain tool functions for Vyapaar AI agent.

Tools:
- launch_offer_tool: Creates a campaign record via internal DB call
- draft_reorder_tool: Generates WhatsApp message text for reorder (does NOT send)
- generate_credit_file_tool: Creates a lender-ready PDF via ReportLab
"""

from __future__ import annotations

import json
import os
from datetime import datetime
from typing import Any

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from sqlalchemy.orm import Session

from database import Campaign, CreditDoc, SessionLocal, Transaction


# ---------------------------------------------------------------------------
# Launch Offer Tool
# ---------------------------------------------------------------------------

def launch_offer_tool(
    discount_pct: float,
    target_segment: str,
    start_hour: int,
    end_hour: int,
    estimated_reach: int,
    title: str = "",
) -> dict[str, Any]:
    """
    Creates a campaign record in the database.
    Called only after merchant approval.

    Returns a dict with campaign_id, status, and estimated_redemptions.
    """
    db: Session = SessionLocal()
    try:
        now = datetime.now()
        start_time = now.replace(hour=max(0, min(23, start_hour)), minute=0, second=0)
        end_time   = now.replace(hour=max(0, min(23, end_hour)),   minute=59, second=59)

        if not title:
            title = f"{discount_pct:.0f}% Off for {target_segment.replace('_', ' ').title()}"

        campaign = Campaign(
            created_at=now,
            title=title,
            discount_pct=discount_pct,
            target_segment=target_segment,
            start_time=start_time,
            end_time=end_time,
            estimated_reach=estimated_reach,
            status="active",
        )
        db.add(campaign)
        db.commit()
        db.refresh(campaign)

        # Estimate redemptions: typically 30-50% of reach for 5-15% offers
        redemption_rate = 0.4 if discount_pct <= 15 else (0.55 if discount_pct <= 30 else 0.65)
        estimated_redemptions = int(estimated_reach * redemption_rate)

        return {
            "campaign_id": campaign.id,
            "title": campaign.title,
            "status": "active",
            "discount_pct": discount_pct,
            "target_segment": target_segment,
            "estimated_reach": estimated_reach,
            "estimated_redemptions": estimated_redemptions,
            "start_time": start_time.isoformat(),
            "end_time": end_time.isoformat(),
        }
    except Exception as exc:
        db.rollback()
        return {"error": str(exc), "status": "failed"}
    finally:
        db.close()


# ---------------------------------------------------------------------------
# Draft Reorder Tool
# ---------------------------------------------------------------------------

def draft_reorder_tool(
    sku: str,
    supplier_name: str,
    supplier_phone: str,
    quantity: int,
    delivery_day: str = "tomorrow",
    item_name: str = "",
) -> dict[str, Any]:
    """
    Generates a WhatsApp reorder message draft.
    Does NOT actually send the message — returns the text for merchant review.
    """
    from guardrails.pii_masker import mask_pii

    delivery_map = {
        "today": "aaj",
        "tomorrow": "kal",
        "day_after": "parso",
    }
    delivery_hindi = delivery_map.get(delivery_day, delivery_day)

    whatsapp_body = (
        f"Namaste {supplier_name}! 🙏\n\n"
        f"Laxmi Kirana Store, Karol Bagh se Devendra ji bol rahe hain.\n\n"
        f"*Order Request:*\n"
        f"• Item: {item_name or sku}\n"
        f"• Quantity: {quantity} units\n"
        f"• Delivery: {delivery_hindi} ({delivery_day})\n\n"
        f"Please confirm availability aur pricing.\n\n"
        f"_Sent via Vyapaar AI_ 🤖"
    )

    # Mask PII before returning (phone is already masked in proposal context)
    masked_body = mask_pii(whatsapp_body)

    return {
        "message_draft": masked_body,
        "recipient_name": supplier_name,
        "recipient_phone": supplier_phone,  # still masked at this stage
        "sku": sku,
        "quantity": quantity,
        "delivery_day": delivery_day,
        "status": "draft_ready",
        "note": "Review and confirm to send via WhatsApp",
    }


# ---------------------------------------------------------------------------
# Generate Credit File Tool (PDF via ReportLab)
# ---------------------------------------------------------------------------

def generate_credit_pdf(
    transactions: list[dict[str, Any]],
    output_path: str = "vyapaar_cashflow.pdf",
) -> str:
    """
    Creates a lender-ready PDF with:
    - Header: Laxmi Kirana Store, GSTIN, period
    - Monthly revenue summary table
    - Top 5 SKUs table
    - Footer disclaimer

    Returns the absolute path of the generated PDF.
    """
    doc = SimpleDocTemplate(output_path, pagesize=A4, topMargin=40, bottomMargin=40)
    styles = getSampleStyleSheet()
    story: list = []

    # ---- Header ----
    title_style = styles["Title"]
    story.append(Paragraph("Laxmi Kirana Store", title_style))
    story.append(Paragraph("GSTIN: 29ABCDE1234F1Z5", styles["Normal"]))
    if transactions:
        dates = sorted(t["timestamp"] for t in transactions)
        period_start = dates[0][:10]
        period_end   = dates[-1][:10]
    else:
        period_start = period_end = "N/A"
    story.append(Paragraph(f"Cash Flow Report | Period: {period_start} – {period_end}", styles["Normal"]))
    story.append(Spacer(1, 20))

    # ---- Monthly summary ----
    story.append(Paragraph("Monthly Revenue Summary", styles["Heading2"]))
    story.append(Spacer(1, 6))

    # Aggregate by month
    monthly: dict[str, dict[str, Any]] = {}
    sku_revenue: dict[str, float] = {}
    sku_names: dict[str, str] = {}

    for t in transactions:
        try:
            ts = datetime.fromisoformat(t["timestamp"])
        except (ValueError, TypeError):
            continue
        month_key = ts.strftime("%b %Y")
        if month_key not in monthly:
            monthly[month_key] = {"revenue": 0.0, "transactions": 0, "days": set()}
        monthly[month_key]["revenue"]      += t["amount"]
        monthly[month_key]["transactions"] += 1
        monthly[month_key]["days"].add(ts.strftime("%Y-%m-%d"))

        sku = t.get("item_sku", "UNKNOWN")
        sku_revenue[sku] = sku_revenue.get(sku, 0.0) + t["amount"]
        sku_names[sku]   = t.get("item_name", sku)

    # Monthly table
    month_table_data = [["Month", "Revenue (₹)", "Transactions", "Avg Daily (₹)"]]
    for month_key, data in sorted(monthly.items(), key=lambda x: datetime.strptime(x[0], "%b %Y")):
        avg_d = data["revenue"] / max(len(data["days"]), 1)
        month_table_data.append([
            month_key,
            f"₹{data['revenue']:,.0f}",
            str(data["transactions"]),
            f"₹{avg_d:,.0f}",
        ])

    # Totals row
    total_rev   = sum(d["revenue"] for d in monthly.values())
    total_txns  = sum(d["transactions"] for d in monthly.values())
    total_days  = sum(len(d["days"]) for d in monthly.values())
    overall_avg = total_rev / max(total_days, 1)
    month_table_data.append(["TOTAL", f"₹{total_rev:,.0f}", str(total_txns), f"₹{overall_avg:,.0f}"])

    month_table = Table(month_table_data, colWidths=[100, 120, 120, 130])
    month_table.setStyle(TableStyle([
        ("BACKGROUND",   (0, 0), (-1, 0),  colors.HexColor("#0070BA")),
        ("TEXTCOLOR",    (0, 0), (-1, 0),  colors.white),
        ("FONTNAME",     (0, 0), (-1, 0),  "Helvetica-Bold"),
        ("FONTSIZE",     (0, 0), (-1, 0),  11),
        ("BACKGROUND",   (0, -1), (-1, -1), colors.HexColor("#E8F4FF")),
        ("FONTNAME",     (0, -1), (-1, -1), "Helvetica-Bold"),
        ("ALIGN",        (1, 0), (-1, -1), "RIGHT"),
        ("GRID",         (0, 0), (-1, -1), 0.5, colors.grey),
        ("ROWBACKGROUNDS", (0, 1), (-1, -2), [colors.white, colors.HexColor("#F7FAFF")]),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING",    (0, 0), (-1, -1), 6),
    ]))
    story.append(month_table)
    story.append(Spacer(1, 20))

    # ---- Top 5 SKUs ----
    story.append(Paragraph("Top 5 Products by Revenue", styles["Heading2"]))
    story.append(Spacer(1, 6))

    top_skus = sorted(sku_revenue.items(), key=lambda x: x[1], reverse=True)[:5]
    sku_table_data = [["SKU", "Product Name", "Revenue (₹)"]]
    for sku, rev in top_skus:
        sku_table_data.append([sku, sku_names.get(sku, sku), f"₹{rev:,.0f}"])

    sku_table = Table(sku_table_data, colWidths=[130, 220, 120])
    sku_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0),  colors.HexColor("#0070BA")),
        ("TEXTCOLOR",  (0, 0), (-1, 0),  colors.white),
        ("FONTNAME",   (0, 0), (-1, 0),  "Helvetica-Bold"),
        ("ALIGN",      (2, 0), (2, -1),  "RIGHT"),
        ("GRID",       (0, 0), (-1, -1), 0.5, colors.grey),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F7FAFF")]),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING",    (0, 0), (-1, -1), 6),
    ]))
    story.append(sku_table)
    story.append(Spacer(1, 30))

    # ---- Footer ----
    footer_style = styles["Italic"]
    story.append(Paragraph(
        "Generated by Vyapaar AI · PII masked · Not for redistribution",
        footer_style,
    ))
    story.append(Paragraph(
        f"Generated at: {datetime.now().strftime('%d %b %Y %H:%M')}",
        footer_style,
    ))

    doc.build(story)
    return os.path.abspath(output_path)


def generate_credit_file_tool(db: Session, period_days: int = 90) -> dict[str, Any]:
    """
    Fetches transaction data, generates a PDF credit file, records in credit_docs table.
    Returns dict with file_path and summary stats.
    """
    from datetime import timedelta
    now = datetime.now()
    cutoff = now - timedelta(days=period_days)

    txns_orm = (
        db.query(Transaction)
        .filter(Transaction.timestamp >= cutoff)
        .order_by(Transaction.timestamp)
        .all()
    )

    txns = [
        {
            "timestamp": t.timestamp.isoformat(),
            "amount": t.amount,
            "item_sku": t.item_sku,
            "item_name": t.item_name,
            "payment_mode": t.payment_mode,
        }
        for t in txns_orm
    ]

    total_revenue = sum(t["amount"] for t in txns)
    days_active   = len({t["timestamp"][:10] for t in txns})
    avg_daily     = total_revenue / max(days_active, 1)

    output_path = os.path.join(os.getcwd(), "vyapaar_cashflow.pdf")
    file_path   = generate_credit_pdf(txns, output_path=output_path)

    # Record in DB
    doc = CreditDoc(
        created_at=now,
        doc_type="cashflow_pdf",
        file_path=file_path,
        period_start=cutoff,
        period_end=now,
        total_revenue=round(total_revenue, 2),
        avg_daily=round(avg_daily, 2),
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    return {
        "doc_id": doc.id,
        "file_path": file_path,
        "period_days": period_days,
        "total_revenue": round(total_revenue, 2),
        "avg_daily": round(avg_daily, 2),
        "transactions": len(txns),
        "status": "generated",
    }
