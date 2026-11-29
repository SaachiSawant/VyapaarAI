"""
routers/settlements.py — Paytm Settlement Detective endpoints.
Answers "Mera paisa kahan hai?" from real SQLite settlement batches.
"""

from __future__ import annotations

from datetime import datetime
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import AuditLog, PaymentException, Settlement, get_db
from guardrails.pii_masker import mask_id_for_display
from models import (
    ExceptionsFeedResponse,
    PaymentExceptionOut,
    SettlementDetectiveSummary,
    SettlementOut,
    SupportTicketSubmitRequest,
    SupportTicketSubmitResponse,
)

router = APIRouter(tags=["Settlements"])


def build_detective_summary(db: Session) -> dict:
    """Compute settled, in-transit, and on-hold rupee totals + bilingual explanation."""
    batches = db.query(Settlement).order_by(Settlement.batch_date.desc(), Settlement.id.desc()).all()

    settled_total = round(sum(b.net_amount for b in batches if b.status == "settled"), 2)
    in_transit_total = round(sum(b.net_amount for b in batches if b.status == "in_transit"), 2)
    on_hold_batches = [b for b in batches if b.status == "on_hold"]
    on_hold_total = round(sum(b.net_amount for b in on_hold_batches), 2)

    latest_settled = next((b for b in batches if b.status == "settled" and b.utr), None)
    latest_utr = latest_settled.utr if latest_settled else None
    bank_last4 = batches[0].bank_account_last4 if batches else "4821"

    in_transit_batch = next((b for b in batches if b.status == "in_transit"), None)
    next_eta = (
        in_transit_batch.expected_at.strftime("%d %b, %I:%M %p")
        if in_transit_batch and in_transit_batch.expected_at
        else "Tomorrow 8:00 AM"
    )

    hold_note_en = (
        f" ₹{on_hold_total:,.0f} is on T+1 clearing ({on_hold_batches[0].hold_reason})"
        if on_hold_batches
        else " Zero holds."
    )
    hold_note_hi = (
        f" ₹{on_hold_total:,.0f} Card/Wallet T+1 क्लियरिंग में रुका है (कल 11 AM ऑटो-रिलीज़ होगा)।"
        if on_hold_batches
        else " कोई भी पैसा होल्ड पर नहीं है।"
    )

    utr_text = f"UTR {latest_utr}" if latest_utr else "UTR pending"
    summary_hi = (
        f"बैंक खाता XX{bank_last4} में पिछले 3 दिन में ₹{settled_total:,.0f} आ चुके हैं ({utr_text})। "
        f"आज की ₹{in_transit_total:,.0f} की UPI कमाई रास्ते में है और {next_eta} तक पहुंचेगी।{hold_note_hi}"
    )
    summary_en = (
        f"₹{settled_total:,.0f} has already reached bank XX{bank_last4} ({utr_text}). "
        f"Today's ₹{in_transit_total:,.0f} UPI collection is in transit (ETA {next_eta}).{hold_note_en}"
    )

    return {
        "settled_total": settled_total,
        "in_transit_total": in_transit_total,
        "on_hold_total": on_hold_total,
        "latest_utr": latest_utr,
        "bank_account_last4": bank_last4,
        "next_payout_eta": next_eta,
        "summary_hi": summary_hi,
        "summary_en": summary_en,
        "batches": batches,
    }


@router.get("/settlements", response_model=List[SettlementOut])
def list_settlements(db: Session = Depends(get_db)) -> List[SettlementOut]:
    """List recent Paytm settlement batches newest first."""
    return (
        db.query(Settlement)
        .order_by(Settlement.batch_date.desc(), Settlement.id.desc())
        .all()
    )  # type: ignore[return-value]


@router.get("/settlements/detective", response_model=SettlementDetectiveSummary)
def get_settlement_detective(db: Session = Depends(get_db)) -> SettlementDetectiveSummary:
    """Return Settlement Detective breakdown answering 'Mera paisa kahan hai?'."""
    data = build_detective_summary(db)
    return SettlementDetectiveSummary(**data)


@router.get("/settlements/exceptions", response_model=ExceptionsFeedResponse)
def get_payment_exceptions(db: Session = Depends(get_db)) -> ExceptionsFeedResponse:
    """Return captured failed/pending/refund/dispute exceptions with deflection & ticket counts."""
    items = (
        db.query(PaymentException)
        .order_by(PaymentException.created_at.desc(), PaymentException.id.desc())
        .all()
    )
    deflected = sum(1 for e in items if e.status == "explained")
    actionable = sum(1 for e in items if e.status == "ticket_drafted")
    submitted = sum(1 for e in items if e.status == "ticket_submitted")
    return ExceptionsFeedResponse(
        items=items,  # type: ignore[arg-type]
        deflected_count=deflected,
        actionable_count=actionable,
        submitted_count=submitted,
    )


@router.post("/settlements/exceptions/{exception_id}/ticket", response_model=SupportTicketSubmitResponse)
def submit_support_ticket(
    exception_id: int,
    payload: SupportTicketSubmitRequest,
    db: Session = Depends(get_db),
) -> SupportTicketSubmitResponse:
    """HITL-gated Paytm support ticket / dispute submission."""
    if not payload.merchant_confirmed:
        raise HTTPException(status_code=400, detail="merchant_confirmed must be true to submit ticket")

    exc = db.query(PaymentException).filter(PaymentException.id == exception_id).first()
    if exc is None:
        raise HTTPException(status_code=404, detail="Payment exception not found")

    ticket_ref = exc.ticket_ref or f"PTM-TKT-{exception_id:04d}"
    note = (payload.custom_note or exc.ticket_draft or exc.explanation_en).strip()
    exc.status = "ticket_submitted"
    exc.ticket_ref = ticket_ref

    log = AuditLog(
        timestamp=datetime.now(),
        action_type="support_ticket",
        masked_id=mask_id_for_display(exc.txnid),
        details=f"Paytm Support Ticket {ticket_ref} submitted for {exc.exception_type} (₹{exc.amount:,.0f}).",
        status="done",
        executed_by="merchant",
        proposed_action=note[:240],
        confirmed_action=ticket_ref,
    )
    db.add(log)
    db.commit()
    db.refresh(exc)
    db.refresh(log)

    return SupportTicketSubmitResponse(
        success=True,
        ticket_ref=ticket_ref,
        exception=PaymentExceptionOut.model_validate(exc),
        audit_id=log.id,
        message=f"Support ticket {ticket_ref} submitted with merchant approval.",
    )
