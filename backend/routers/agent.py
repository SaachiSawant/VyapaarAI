"""
routers/agent.py — Agent (LangGraph) endpoints for Vyapaar AI API.
"""

from __future__ import annotations

import json
import os
from datetime import datetime, timedelta
from typing import List

from fastapi import APIRouter, Body, Depends, HTTPException
from sqlalchemy.orm import Session

from agent.graph import run_analysis_pipeline, run_verify_pipeline
from agent.llm import generate_gemini_content
from analytics.anomaly import AnalyticsService
from database import AuditLog, KhataEntry, PaymentException, Transaction, get_db
from guardrails.pii_masker import mask_pii
from models import (
    ActionApproval,
    ActionDismiss,
    ActionResult,
    AgentChatRequest,
    AgentChatResponse,
    AgentRequest,
    AgentResponse,
    AuditLogOut,
    ProposedAction,
)
from routers.rag import POLICY_DOCS
from routers.settlements import build_detective_summary

router = APIRouter(tags=["Agent"])


@router.post("/agent/analyze", response_model=AgentResponse)
def analyze(
    payload: AgentRequest = Body(default_factory=AgentRequest),
    db: Session = Depends(get_db),
) -> AgentResponse:
    """
    Run the full LangGraph sense → reason → act pipeline.
    Returns the agent insight and proposed actions — nothing is executed yet.
    """
    try:
        result = run_analysis_pipeline(db)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Agent pipeline error: {exc}") from exc

    proposed = [
        ProposedAction(
            action_type = a.get("action_type", "unknown"),
            reasoning   = a.get("reasoning", ""),
            details     = a.get("details", {}),
            risk_level  = a.get("risk_level", "low"),
        )
        for a in result.get("proposed_actions", [])
    ]

    return AgentResponse(
        insight          = result.get("insight", ""),
        proposed_actions = proposed,
        pending_approval = result.get("pending_approval", True),
        run_id           = result.get("run_id"),
    )


@router.post("/agent/confirm", response_model=ActionResult)
def confirm_action(payload: ActionApproval, db: Session = Depends(get_db)) -> ActionResult:
    """
    Execute a single merchant-approved action via the verify node.
    Logs result to audit_logs.
    """
    if not payload.merchant_confirmed:
        raise HTTPException(status_code=400, detail="merchant_confirmed must be true to execute action")

    try:
        result = run_verify_pipeline(
            db,
            payload.action_type,
            payload.action_data,
            audit_id=payload.audit_id,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Action execution error: {exc}") from exc

    return ActionResult(
        success     = result.get("success", False),
        action_type = payload.action_type,
        result      = result.get("result", {}),
        audit_id    = result.get("audit_id"),
        message     = result.get("message", ""),
    )


@router.post("/agent/dismiss")
def dismiss_action(payload: ActionDismiss, db: Session = Depends(get_db)) -> dict:
    """Mark a pending action in audit_logs as dismissed by the merchant."""
    if payload.audit_id:
        log = db.query(AuditLog).filter(AuditLog.id == payload.audit_id).first()
        if log:
            log.status = "dismissed"
            log.timestamp = datetime.now()
            log.executed_by = "merchant"
            db.commit()
            return {"success": True, "audit_id": log.id, "status": "dismissed"}
    return {"success": True, "status": "dismissed"}


@router.get("/agent/actions", response_model=List[AuditLogOut])
def get_actions(db: Session = Depends(get_db)) -> List[AuditLogOut]:
    """Return all pending and completed actions from audit_logs, newest first."""
    logs = (
        db.query(AuditLog)
        .filter(AuditLog.action_type.in_(["launch_offer", "draft_reorder", "generate_credit_file", "draft_udhar_reminder", "support_ticket"]))
        .order_by(AuditLog.timestamp.desc())
        .all()
    )
    return logs  # type: ignore[return-value]


@router.post("/agent/chat", response_model=AgentChatResponse)
def chat_with_copilot(
    payload: AgentChatRequest,
    db: Session = Depends(get_db),
) -> AgentChatResponse:
    """
    Real Gemini-powered merchant Q&A grounded in live PII-masked SQLite data:
    - /api/transactions/summary + yesterday comparison + hourly peaks/dips
    - Inventory alerts (near-expiry & low stock)
    - Settlement Detective ('Mera paisa kahan hai?')
    - Khata pending udhar summary
    - Paytm/GST policy docs
    """
    summary = AnalyticsService.get_daily_summary(db)
    anomalies = AnalyticsService.get_anomalies(db)
    credit_score = AnalyticsService.get_credit_score(db)
    settlements = build_detective_summary(db)

    now = datetime.now()
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    yest_start = today_start - timedelta(days=1)
    yest_txns = (
        db.query(Transaction)
        .filter(Transaction.timestamp >= yest_start, Transaction.timestamp < today_start)
        .all()
    )
    yest_rev = round(sum(t.amount for t in yest_txns), 2)
    today_txns = (
        db.query(Transaction)
        .filter(Transaction.timestamp >= today_start)
        .all()
    )
    hourly_rev: dict[int, float] = {}
    for t in today_txns:
        h = t.timestamp.hour
        hourly_rev[h] = hourly_rev.get(h, 0.0) + t.amount
    peak_hour = max(hourly_rev.items(), key=lambda x: x[1])[0] if hourly_rev else 9

    khata_rows = db.query(KhataEntry).filter(KhataEntry.direction == "udhar", KhataEntry.status != "settled").all()
    khata_summary = [
        {"customer": r.customer_name, "amount": r.amount, "due_days": r.due_days, "item": r.item_note}
        for r in khata_rows[:6]
    ]
    exceptions = db.query(PaymentException).order_by(PaymentException.created_at.desc()).limit(6).all()
    exc_summary = [
        {
            "txnid": e.txnid,
            "amount": e.amount,
            "type": e.exception_type,
            "status": e.status,
            "explanation_hi": e.explanation_hi,
            "ticket_ref": e.ticket_ref,
        }
        for e in exceptions
    ]
    avg_today = round(sum(t.amount for t in today_txns) / max(len(today_txns), 1), 2)
    avg_yest = round(yest_rev / max(len(yest_txns), 1), 2)
    intel = AnalyticsService.get_performance_intelligence(db)

    grounded_context = mask_pii(
        json.dumps(
            {
                "store": "Laxmi Kirana Store, Karol Bagh (Paytm Merchant)",
                "positioning": "Paytm's AI Soundbox gives insights; Vyapaar closes the loop",
                "authorized_data_streams": intel["data_streams"],
                "today_summary": summary,
                "sales_drop_payment_signals": {
                    "yesterday_revenue": yest_rev,
                    "yesterday_txn_count": len(yest_txns),
                    "avg_bill_today": avg_today,
                    "avg_bill_yesterday": avg_yest,
                    "peak_hour_today": intel["peak_hour_label"],
                    "slow_hour_today": intel["slow_hour_label"],
                    "failed_or_pending_count": len([e for e in exceptions if e.exception_type in ("failed_upi", "pending_upi")]),
                    "failed_or_pending_amount": sum(e.amount for e in exceptions if e.exception_type in ("failed_upi", "pending_upi")),
                },
                "whats_working": intel["whats_working"],
                "whats_not_working": intel["whats_not_working"],
                "multi_month_trends": intel["monthly_trends"],
                "yearly_trends": intel["yearly_trends"],
                "payment_exceptions_and_disputes": exc_summary,
                "inventory_alerts_parchi_closing": anomalies[:5],
                "settlement_detective": {
                    "settled_total": settlements["settled_total"],
                    "in_transit_total": settlements["in_transit_total"],
                    "on_hold_total": settlements["on_hold_total"],
                    "latest_utr": settlements["latest_utr"],
                    "bank_last4": settlements["bank_account_last4"],
                    "next_payout_eta": settlements["next_payout_eta"],
                    "summary_hi": settlements["summary_hi"],
                    "summary_en": settlements["summary_en"],
                },
                "pending_udhar_total": round(sum(r.amount for r in khata_rows), 2),
                "pending_udhar_entries": khata_summary,
                "illustrative_loan_readiness_score": credit_score,
                "paytm_policy_notes": [{"title": d["title"], "content": d["content"]} for d in POLICY_DOCS],
            },
            default=str,
            ensure_ascii=False,
        )
    )

    lang_rule = (
        "Reply in natural Devanagari Hindi with English product/tech terms in Latin script (e.g., Paytm, UPI, Amul Milk, UTR, score). Keep it concise (2-4 short sentences)."
        if payload.lang.startswith("hi")
        else "Reply in crisp Hinglish/English (merchant-friendly, 2-4 short sentences)."
    )
    sys_prompt = (
        "You are Paytm Merchant Copilot for Devendra ji (Laxmi Kirana Store). "
        f"{lang_rule} "
        "ONLY cite numbers, UTRs, products, and customer balances present in the grounded JSON below. "
        "Never invent figures or expose masked tokens. If asked 'Mera paisa kahan hai?', explain settled UTR vs in-transit vs on-hold amounts. "
        "If asked 'Kal se kam kyun?', compare today_summary.revenue against yesterday_revenue, revenue_last_week_same_day, and slow_hours."
    )

    history_text = "\n".join(f"{m.role}: {mask_pii(m.text)}" for m in payload.history[-4:])
    user_prompt = (
        f"Grounded Store Context (PII-masked):\n{grounded_context}\n\n"
        f"Recent conversation:\n{history_text}\n\n"
        f"Merchant question: {mask_pii(payload.question)}"
    )

    answer, model_used = generate_gemini_content(
        parts=[{"text": user_prompt}],
        system_instruction=sys_prompt,
        temperature=0.25,
        timeout=12.0,
    )
    if answer and model_used:
        return AgentChatResponse(
            answer=answer,
            source_title="Grounded in live Paytm summary + settlements",
            grounded=True,
            model_used=model_used,
        )

    # Deterministic grounded fallback (still uses real DB summary, never static canned guesses)
    q_low = payload.question.lower()
    if any(k in q_low for k in ("paisa", "settlement", "utr", "bank", "kahan", "पैसा", "खाते")):
        ans = settlements["summary_hi"] if payload.lang.startswith("hi") else settlements["summary_en"]
    elif any(k in q_low for k in ("udhar", "khata", "baaki", "उधार", "खाता")):
        total_u = sum(r.amount for r in khata_rows)
        ans = (
            f"अभी {len(khata_rows)} ग्राहकों पर कुल ₹{total_u:,.0f} उधार बाकी है।"
            if payload.lang.startswith("hi")
            else f"{len(khata_rows)} customers currently owe ₹{total_u:,.0f} in pending Udhar."
        )
    else:
        rev = summary["revenue"]
        ans = (
            f"आज अब तक ₹{rev:,.0f} की कमाई हुई है ({summary['transaction_count']} लेन-देन)। कल की कुल कमाई ₹{yest_rev:,.0f} थी और {settlements['summary_hi']}"
            if payload.lang.startswith("hi")
            else f"Today's revenue is ₹{rev:,.0f} across {summary['transaction_count']} transactions (yesterday: ₹{yest_rev:,.0f}). Peak hour: {peak_hour}:00."
        )
    return AgentChatResponse(
        answer=ans,
        source_title="Live SQLite Summary",
        grounded=True,
        model_used="deterministic-grounded",
    )
