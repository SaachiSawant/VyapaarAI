"""
routers/khata.py — Voice-first Udhar / Khata ledger endpoints.
Pipeline: Voice Audio -> Sarvam STT (or Gemini multimodal fallback) -> Gemini LLM Parser -> khata_entries -> HITL Reminder.
"""

from __future__ import annotations

import base64
import json
import os
import re
from datetime import datetime
from typing import List, Optional

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from sqlalchemy.orm import Session

from agent.llm import generate_gemini_content
from database import AuditLog, KhataEntry, get_db
from guardrails.pii_masker import mask_id_for_display, mask_pii
from models import KhataCreateRequest, KhataEntryOut, KhataParseResponse, KhataRemindRequest

router = APIRouter(tags=["Khata"])


def _draft_udhar_whatsapp(customer_name: str, amount: float, item_note: str | None, due_days: int) -> str:
    item_part = f" ({item_note})" if item_note else ""
    days_part = f" ({due_days} दिन से बाकी)" if due_days >= 3 else ""
    return (
        f"नमस्ते {customer_name} जी 🙏\n"
        f"लक्ष्मी किराना, करोल बाग़ से देवेंद्र जी बोल रहा हूँ।\n"
        f"आपका ₹{amount:,.0f}{item_part} का हिसाब{days_part} बाकी है।\n"
        f"सुविधा अनुसार Paytm UPI (laxmikirana@ptyes) पर जमा करा दीजिएगा। धन्यवाद!"
    )


def _to_out(row: KhataEntry) -> KhataEntryOut:
    masked_phone = mask_id_for_display(row.customer_phone) if row.customer_phone else "98•••••000"
    return KhataEntryOut(
        id=row.id,
        created_at=row.created_at,
        customer_name=row.customer_name,
        customer_phone_masked=masked_phone,
        amount=row.amount,
        direction=row.direction,
        item_note=row.item_note,
        due_days=row.due_days,
        status=row.status,
        raw_transcript=row.raw_transcript,
        draft_whatsapp=_draft_udhar_whatsapp(row.customer_name, row.amount, row.item_note, row.due_days),
    )


def _normalize_audio_mime(filename: str, content_type: str) -> tuple[str, str]:
    raw_mime = (content_type or "").split(";")[0].strip().lower()
    if raw_mime in {"audio/x-m4a", "audio/m4a", "audio/aac"}:
        raw_mime = "audio/mp4"
    elif not raw_mime or raw_mime == "application/octet-stream":
        ext = os.path.splitext(filename or "")[1].lower()
        raw_mime = {
            ".webm": "audio/webm",
            ".wav": "audio/wav",
            ".mp3": "audio/mpeg",
            ".ogg": "audio/ogg",
        }.get(ext, "audio/mp4")
    ext_map = {
        "audio/webm": "voice.webm",
        "audio/wav": "voice.wav",
        "audio/mpeg": "voice.mp3",
        "audio/ogg": "voice.ogg",
        "audio/mp4": "voice.m4a",
    }
    return raw_mime, ext_map.get(raw_mime, filename or "voice.m4a")


async def transcribe_audio_bytes(audio_bytes: bytes, filename: str, content_type: str) -> tuple[str, str]:
    """Shared STT pipeline: Sarvam (`saaras:v4`) -> Groq (`whisper-large-v3-turbo`) -> Gemini audio."""
    mime, clean_name = _normalize_audio_mime(filename, content_type)
    sarvam_key = os.getenv("SARVAM_API_KEY", "")
    if sarvam_key and sarvam_key != "your_sarvam_api_key_here":
        for model in ("saaras:v4", "saarika:v2.5"):
            try:
                async with httpx.AsyncClient(timeout=25.0) as client:
                    data = {"model": model, "language_code": "hi-IN"}
                    if model.startswith("saaras"):
                        data["mode"] = "codemix"
                    resp = await client.post(
                        "https://api.sarvam.ai/speech-to-text",
                        headers={"api-subscription-key": sarvam_key},
                        files={"file": (clean_name, audio_bytes, mime)},
                        data=data,
                    )
                    if resp.status_code == 200:
                        txt = (resp.json().get("transcript") or "").strip()
                        if txt:
                            return txt, f"sarvam:{model}"
            except Exception:
                continue

    groq_key = os.getenv("GROQ_API_KEY", "").strip()
    if groq_key and groq_key != "your_groq_api_key_here":
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(
                    "https://api.groq.com/openai/v1/audio/transcriptions",
                    headers={"Authorization": f"Bearer {groq_key}"},
                    files={"file": (clean_name, audio_bytes, mime)},
                    data={
                        "model": "whisper-large-v3-turbo",
                        "prompt": (
                            "Indian kirana shopkeeper speaking Hindi, Hinglish, and English brand names: "
                            "Amul Milk, Bread, Paneer, Dahi, Curd, Eggs, Maggi, Parle-G, Atta, Salt, Oil, Udhar, Jama, Rohit, Sharma ji."
                        ),
                    },
                )
                if resp.status_code == 200:
                    txt = (resp.json().get("text") or "").strip()
                    if txt:
                        return txt, "groq:whisper-large-v3-turbo"
        except Exception:
            pass

    b64 = base64.b64encode(audio_bytes).decode("ascii")
    txt, _ = generate_gemini_content(
        parts=[
            {"text": "Transcribe this Indian shopkeeper Hindi/Hinglish voice note verbatim in plain text. Output only the transcript. If there is no speech, output EMPTY."},
            {"inline_data": {"mime_type": mime, "data": b64}},
        ],
        temperature=0.1,
        timeout=20.0,
    )
    if txt and txt.strip().upper() != "EMPTY":
        return txt.strip(), "gemini-audio"

    raise HTTPException(
        status_code=422,
        detail="Could not catch clear speech in the recording — please speak louder or type below.",
    )


async def _transcribe_audio(audio_bytes: bytes, filename: str, content_type: str) -> tuple[str, str]:
    return await transcribe_audio_bytes(audio_bytes, filename, content_type)


def _parse_khata_with_llm(transcript: str) -> dict:
    """Parse Hindi/Hinglish udhar text into structured fields using Gemini + deterministic fallback."""
    masked = mask_pii(transcript)
    prompt = (
        "Extract kirana store khata (credit/payment) entry from this Hinglish transcript.\n"
        "Return ONLY valid JSON with keys:\n"
        '{"customer_name": string, "amount": number, "direction": "udhar" or "jama", "item_note": string, "due_days": integer}\n'
        f"Transcript: {masked}"
    )
    raw, _ = generate_gemini_content(parts=[{"text": prompt}], temperature=0.1, timeout=12.0)
    if raw:
        try:
            if raw.startswith("```"):
                raw = raw.split("```")[1]
                if raw.startswith("json"):
                    raw = raw[4:]
            parsed = json.loads(raw.strip())
            if float(parsed.get("amount", 0)) > 0:
                return {
                    "customer_name": str(parsed.get("customer_name") or "Regular Customer")[:80],
                    "amount": float(parsed["amount"]),
                    "direction": "jama" if str(parsed.get("direction", "")).lower() == "jama" else "udhar",
                    "item_note": str(parsed.get("item_note") or "Kirana groceries")[:180],
                    "due_days": int(parsed.get("due_days") or 7),
                }
        except Exception:
            pass

    # Deterministic fallback parser
    amt_match = re.search(r"(?:₹|rs\.?|rupaye)?\s*(\d+(?:,\d+)*(?:\.\d{1,2})?)", transcript, re.IGNORECASE)
    if not amt_match:
        raise HTTPException(
            status_code=422,
            detail="Amount not detected — please mention an amount (e.g. 'Rohit ko 450 rupaye udhar').",
        )
    amount = float(amt_match.group(1).replace(",", ""))
    words = [w for w in re.findall(r"[A-Za-z\u0900-\u097F]+", transcript) if w.lower() not in {"ko", "ka", "ki", "udhar", "likho", "rupaye", "rs", "jama", "de", "diya", "hai"}]
    name = " ".join(words[:2]).title() if words else "Mohalla Customer"
    direction = "jama" if re.search(r"\b(jama|paid|diya|received)\b", transcript, re.IGNORECASE) else "udhar"
    return {
        "customer_name": name,
        "amount": amount,
        "direction": direction,
        "item_note": transcript[:140],
        "due_days": 7,
    }


@router.get("/khata")
def list_khata(db: Session = Depends(get_db)) -> dict:
    """Return khata entries plus total pending udhar summary."""
    rows = db.query(KhataEntry).order_by(KhataEntry.created_at.desc(), KhataEntry.id.desc()).all()
    items: List[KhataEntryOut] = [_to_out(r) for r in rows]
    pending_udhar = round(sum(r.amount for r in rows if r.direction == "udhar" and r.status != "settled"), 2)
    pending_count = sum(1 for r in rows if r.direction == "udhar" and r.status != "settled")
    return {
        "items": items,
        "total_pending_udhar": pending_udhar,
        "pending_count": pending_count,
    }


@router.post("/khata", response_model=KhataEntryOut, status_code=201)
def create_khata_entry(payload: KhataCreateRequest, db: Session = Depends(get_db)) -> KhataEntryOut:
    """Create a khata entry directly."""
    row = KhataEntry(
        created_at=datetime.now(),
        customer_name=payload.customer_name,
        customer_phone=payload.customer_phone or "9800000000",
        amount=round(payload.amount, 2),
        direction=payload.direction,
        item_note=payload.item_note,
        due_days=payload.due_days,
        status="pending",
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _to_out(row)


@router.post("/khata/voice-parse", response_model=KhataParseResponse)
async def voice_parse_khata(
    request: Request,
    audio: Optional[UploadFile] = File(default=None),
    transcript: Optional[str] = Form(default=None),
    db: Session = Depends(get_db),
) -> KhataParseResponse:
    """
    Accept either recorded voice audio (multipart `audio`) OR text `transcript` (Form/JSON),
    transcribe via Sarvam STT / Gemini, parse structured Khata fields with Gemini, and persist.
    """
    stt_provider = "text"
    final_transcript = (transcript or "").strip()

    if audio is not None:
        audio_bytes = await audio.read()
        if not audio_bytes:
            raise HTTPException(status_code=400, detail="Empty audio upload")
        final_transcript, stt_provider = await _transcribe_audio(
            audio_bytes,
            audio.filename or "voice.m4a",
            audio.content_type or "audio/mp4",
        )
    elif not final_transcript:
        try:
            body = await request.json()
            final_transcript = str(body.get("transcript") or "").strip()
        except Exception:
            final_transcript = ""

    if not final_transcript:
        raise HTTPException(status_code=400, detail="Provide voice audio or transcript text")

    phone_match = re.search(r"\b([6-9]\d{9})\b", final_transcript)
    parsed = _parse_khata_with_llm(final_transcript)

    row = KhataEntry(
        created_at=datetime.now(),
        customer_name=parsed["customer_name"],
        customer_phone=phone_match.group(1) if phone_match else "9811100000",
        amount=round(parsed["amount"], 2),
        direction=parsed["direction"],
        item_note=parsed["item_note"],
        due_days=parsed["due_days"],
        status="settled" if parsed["direction"] == "jama" else "pending",
        raw_transcript=mask_pii(final_transcript),
    )
    db.add(row)
    db.add(
        AuditLog(
            timestamp=datetime.now(),
            action_type="khata_voice_log",
            masked_id=mask_id_for_display(row.customer_phone or "9811100000"),
            details=f"Voice Khata ({stt_provider}): {row.customer_name} ₹{row.amount:,.0f} ({row.direction})",
            status="done",
            executed_by="merchant",
            proposed_action=row.raw_transcript,
            confirmed_action=row.item_note,
        )
    )
    db.commit()
    db.refresh(row)

    out = _to_out(row)
    return KhataParseResponse(
        transcript=final_transcript,
        stt_provider=stt_provider,
        entry=out,
        draft_whatsapp=out.draft_whatsapp,
    )


@router.post("/khata/{entry_id}/remind")
def send_khata_reminder(
    entry_id: int,
    payload: KhataRemindRequest,
    db: Session = Depends(get_db),
) -> dict:
    """HITL-gated Udhar WhatsApp reminder: only sends after merchant_confirmed=True."""
    if not payload.merchant_confirmed:
        raise HTTPException(status_code=400, detail="merchant_confirmed must be true")

    row = db.query(KhataEntry).filter(KhataEntry.id == entry_id).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Khata entry not found")

    body = payload.custom_body or _draft_udhar_whatsapp(
        row.customer_name, row.amount, row.item_note, row.due_days
    )

    from routers.whatsapp import send_whatsapp
    from models import WhatsAppSendRequest

    wa_res = send_whatsapp(
        WhatsAppSendRequest(to=None, body=body, context=f"udhar_remind_{entry_id}"),
        db=db,
    )
    row.status = "reminded"
    row.reminded_at = datetime.now()
    db.add(
        AuditLog(
            timestamp=datetime.now(),
            action_type="draft_udhar_reminder",
            masked_id=mask_id_for_display(row.customer_phone or "9800000000"),
            details=f"Udhar reminder approved for {row.customer_name} (₹{row.amount:,.0f}).",
            status="done",
            executed_by="merchant",
            proposed_action=body[:240],
            confirmed_action=wa_res.message_sid or "simulated",
        )
    )
    db.commit()

    return {
        "success": True,
        "entry": _to_out(row),
        "whatsapp": wa_res,
    }


@router.post("/khata/{entry_id}/settle")
def settle_khata_entry(entry_id: int, db: Session = Depends(get_db)) -> dict:
    """Mark a pending udhar entry as settled."""
    row = db.query(KhataEntry).filter(KhataEntry.id == entry_id).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Khata entry not found")
    row.status = "settled"
    db.commit()
    return {"success": True, "entry": _to_out(row)}
