"""
routers/whatsapp.py — WhatsApp messaging endpoint for Vyapaar AI API.

If Twilio credentials are present in .env, sends a real WhatsApp message
via the Twilio Sandbox. Otherwise, logs a simulated send to audit_logs.
"""

from __future__ import annotations

import os
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import AuditLog, get_db
from guardrails.pii_masker import mask_id_for_display, mask_pii
from models import WhatsAppSendRequest, WhatsAppSendResponse

router = APIRouter(tags=["WhatsApp"])


@router.post("/whatsapp/send", response_model=WhatsAppSendResponse)
def send_whatsapp(payload: WhatsAppSendRequest, db: Session = Depends(get_db)) -> WhatsAppSendResponse:
    """
    Send a WhatsApp message.

    - If TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN are set → real Twilio send.
    - Otherwise → simulated send (logged to audit_logs, returns success).
    """
    account_sid   = os.getenv("TWILIO_ACCOUNT_SID", "")
    auth_token    = os.getenv("TWILIO_AUTH_TOKEN", "")
    from_number   = os.getenv("TWILIO_WHATSAPP_FROM", "whatsapp:+14155238886")

    # Always mask PII from body before logging / sending
    masked_body = mask_pii(payload.body)
    body_preview = masked_body[:80] + ("…" if len(masked_body) > 80 else "")

    # Resolve target number (default to MERCHANT_WHATSAPP from .env for sandbox testing)
    raw_to = (payload.to or "").strip()
    if not raw_to or raw_to.lower() == "default":
        raw_to = os.getenv("MERCHANT_WHATSAPP", "whatsapp:+919999999999")
    to_number = raw_to if raw_to.startswith("whatsapp:") else f"whatsapp:{raw_to}"

    has_credentials = bool(
        account_sid and auth_token
        and account_sid != "your_twilio_sid"
        and auth_token  != "your_twilio_token"
    )

    if has_credentials:
        try:
            from twilio.rest import Client as TwilioClient
            client = TwilioClient(account_sid, auth_token)
            message = client.messages.create(
                body = masked_body,
                from_ = from_number,
                to    = to_number,
            )
            message_sid = message.sid
            simulated   = False
        except Exception as exc:
            raise HTTPException(status_code=502, detail=f"Twilio error: {exc}") from exc
    else:
        # Simulate send
        message_sid = None
        simulated   = True

    # Log to audit
    masked_recipient = mask_id_for_display(to_number.replace("whatsapp:", ""))
    log = AuditLog(
        timestamp        = datetime.now(),
        action_type      = "whatsapp_send",
        masked_id        = masked_recipient,
        details          = f"{'REAL' if not simulated else 'SIMULATED'} WhatsApp send. Preview: {body_preview}",
        status           = "done",
        executed_by      = "system",
        proposed_action  = payload.context or "whatsapp_send",
        confirmed_action = message_sid or "simulated",
    )
    db.add(log)
    db.commit()

    return WhatsAppSendResponse(
        success        = True,
        message_sid    = message_sid,
        simulated      = simulated,
        body_preview   = body_preview,
    )
