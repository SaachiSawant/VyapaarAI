"""
routers/voice.py — Morning Voice Digest & Indic TTS (Sarvam AI + cached WAV fallback).
"""

from __future__ import annotations

import base64
import hashlib
import io
import math
import os
import struct
from datetime import datetime
from pathlib import Path
from typing import Any

import httpx
from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from analytics.anomaly import AnalyticsService
from database import get_db

router = APIRouter(tags=["Voice"])
VOICE_CACHE_DIR = Path(__file__).resolve().parent.parent / ".voice_cache"


@router.get("/digest")
def get_morning_digest(db: Session = Depends(get_db)) -> dict[str, Any]:
    """
    Build bilingual (Devanagari Hindi + English) morning digest strictly from:
    1. Paytm transaction stream (revenue, peak/slow hours, anomalies)
    2. Voice + Parchi + 9:30 PM Closing stock ledger (what is working vs not working)
    """
    summary = AnalyticsService.get_daily_summary(db)
    anomalies = AnalyticsService.get_anomalies(db)
    score = AnalyticsService.get_credit_score(db)
    intel = AnalyticsService.get_performance_intelligence(db)

    rev = int(round(summary.get("revenue", 0)))
    pct = summary.get("revenue_change_pct", 0.0)
    customers = summary.get("customers", 0)
    near_expiry = [a for a in anomalies if a.get("alert_type") == "near_expiry"]
    low_stock = [a for a in anomalies if a.get("alert_type") in ("low_stock", "out_of_stock")]
    top_win = intel["whats_working"][0] if intel.get("whats_working") else None
    peak_hr = intel.get("peak_hour_label", "9:00")
    slow_hr = intel.get("slow_hour_label", "16:00")

    trend_hi = f"पिछले सप्ताह से {abs(pct):.0f} प्रतिशत {'ज़्यादा' if pct >= 0 else 'कम'}"
    trend_en = f"{abs(pct):.0f}% {'above' if pct >= 0 else 'below'} last week"

    working_hi = (
        f"सबसे अच्छा चल रहा है {top_win['name']} (आज {top_win['sold_today']} बिके, पीक समय {peak_hr})।"
        if top_win
        else f"पीक समय {peak_hr} रहा।"
    )
    working_en = (
        f"Working best: {top_win['name']} ({top_win['sold_today']} sold today, peak {peak_hr})."
        if top_win
        else f"Peak hour: {peak_hr}."
    )

    expiry_hi = (
        f"कमज़ोर हिस्सा: धीमा समय {slow_hr} और {near_expiry[0]['name']} के {near_expiry[0]['current_stock']} पैकेट शाम तक expire हो सकते हैं — 15 प्रतिशत discount offer चलाएँ?"
        if near_expiry
        else f"कमज़ोर समय {slow_hr} रहा; सभी perishable स्टॉक ठीक हैं।"
    )
    expiry_en = (
        f"Needs attention: slow window {slow_hr} and {near_expiry[0]['current_stock']} units of {near_expiry[0]['name']} expire soon — launch a 15% discount offer?"
        if near_expiry
        else f"Slow window: {slow_hr}; perishable stock is healthy."
    )

    stock_hi = (
        f"{low_stock[0]['name']} का stock कम ({low_stock[0]['current_stock']} यूनिट) है, WhatsApp reorder तैयार है।"
        if low_stock
        else ""
    )
    stock_en = (
        f"{low_stock[0]['name']} is running low ({low_stock[0]['current_stock']} left) — reorder draft ready."
        if low_stock
        else ""
    )

    # Pure Devanagari Hindi with English product words in Latin script (clean pronunciation in ElevenLabs & Sarvam)
    hindi_transcript = (
        f"नमस्ते देवेंद्र जी! आज आपकी Paytm बिक्री {rev:,} रुपये रही — {trend_hi}। "
        f"{customers} ग्राहकों ने UPI से भुगतान किया। {working_hi} {expiry_hi} {stock_hi} "
        f"आपका अनुमानित loan readiness score 100 में से {score} है।"
    ).strip()

    english_transcript = (
        f"Good morning, Devendra ji! Today's Paytm revenue is ₹{rev:,} — {trend_en}. "
        f"{customers} customers paid via UPI. {working_en} {expiry_en} {stock_en} "
        f"Your illustrative loan readiness score is {score}/100."
    ).strip()

    tts_provider = (
        "elevenlabs"
        if _has_elevenlabs_key()
        else ("sarvam" if _has_sarvam_key() else "web_speech_fallback")
    )

    return {
        "hindi_transcript": hindi_transcript,
        "english_transcript": english_transcript,
        "revenue": rev,
        "revenue_change_pct": pct,
        "customers": customers,
        "alert_count": len(anomalies),
        "credit_score": score,
        "tts_provider": tts_provider,
    }


def _has_elevenlabs_key() -> bool:
    key = os.getenv("ELEVENLABS_API_KEY", "")
    return bool(key and key != "your_elevenlabs_api_key_here")


def _has_sarvam_key() -> bool:
    key = os.getenv("SARVAM_API_KEY", "")
    return bool(key and key != "your_sarvam_api_key_here")


def _build_silent_chime_wav(duration_sec: float = 1.2, sample_rate: int = 16000) -> bytes:
    """Generate a gentle 2-tone chime WAV buffer as offline audio fallback."""
    n_samples = int(duration_sec * sample_rate)
    buf = io.BytesIO()
    # WAV header (PCM 16-bit mono)
    data_size = n_samples * 2
    buf.write(b"RIFF")
    buf.write(struct.pack("<I", 36 + data_size))
    buf.write(b"WAVEfmt ")
    buf.write(struct.pack("<IHHIIHH", 16, 1, 1, sample_rate, sample_rate * 2, 2, 16))
    buf.write(b"data")
    buf.write(struct.pack("<I", data_size))

    for i in range(n_samples):
        t = i / sample_rate
        freq = 523.25 if t < 0.4 else 659.25
        env = max(0.0, 1.0 - (t / duration_sec))
        val = int(6000 * env * math.sin(2 * math.pi * freq * t))
        buf.write(struct.pack("<h", val))
    return buf.getvalue()


@router.get("/voice/tts")
async def synthesize_tts(
    lang: str = Query(default="hi-IN"),
    merchant_id: str = Query(default="merchant_001"),
    db: Session = Depends(get_db),
) -> Response:
    """
    Generate multilingual Hindi/English audio cached by (merchant_id, date, lang):
    1. ElevenLabs (`eleven_multilingual_v2`) if ELEVENLABS_API_KEY is set
    2. Sarvam AI (`bulbul:v3` / `shubh`) as clean fallback if SARVAM_API_KEY is set
    3. Offline fallback WAV chime
    """
    digest = get_morning_digest(db)
    text = digest["hindi_transcript"] if lang.startswith("hi") else digest["english_transcript"]
    today_str = datetime.now().strftime("%Y-%m-%d")
    text_sig = hashlib.sha1(text.encode("utf-8")).hexdigest()[:8]
    safe_merchant = "".join(c for c in merchant_id if c.isalnum() or c in "_-") or "merchant_001"
    safe_lang = "hi" if lang.startswith("hi") else "en"

    VOICE_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cache_mp3 = VOICE_CACHE_DIR / f"{safe_merchant}_{today_str}_{safe_lang}_{text_sig}.mp3"
    cache_wav = VOICE_CACHE_DIR / f"{safe_merchant}_{today_str}_{safe_lang}_{text_sig}.wav"

    if cache_mp3.exists():
        return Response(
            content=cache_mp3.read_bytes(),
            media_type="audio/mpeg",
            headers={"X-Voice-Cache": "HIT"},
        )
    if cache_wav.exists():
        return Response(
            content=cache_wav.read_bytes(),
            media_type="audio/wav",
            headers={"X-Voice-Cache": "HIT"},
        )

    if _has_elevenlabs_key():
        el_key = os.getenv("ELEVENLABS_API_KEY", "")
        voice_id = os.getenv("ELEVENLABS_VOICE_ID", "EXAVITQu4vr4xnSDxMaL")
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(
                    f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}",
                    headers={
                        "xi-api-key": el_key,
                        "Content-Type": "application/json",
                        "Accept": "audio/mpeg",
                    },
                    json={
                        "text": text[:900],
                        "model_id": "eleven_multilingual_v2",
                        "voice_settings": {
                            "stability": 0.55,
                            "similarity_boost": 0.78,
                        },
                    },
                )
                if resp.status_code == 200 and resp.content:
                    cache_mp3.write_bytes(resp.content)
                    return Response(
                        content=resp.content,
                        media_type="audio/mpeg",
                        headers={"X-Voice-Cache": "MISS"},
                    )
        except Exception:
            pass

    if _has_sarvam_key():
        api_key = os.getenv("SARVAM_API_KEY", "")
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.post(
                    "https://api.sarvam.ai/text-to-speech",
                    headers={"api-subscription-key": api_key, "Content-Type": "application/json"},
                    json={
                        "inputs": [text[:450]],
                        "target_language_code": "hi-IN" if lang.startswith("hi") else "en-IN",
                        "speaker": "shubh",
                        "model": "bulbul:v3",
                    },
                )
                if resp.status_code == 200:
                    audios = resp.json().get("audios", [])
                    if audios:
                        wav_bytes = base64.b64decode(audios[0])
                        cache_wav.write_bytes(wav_bytes)
                        return Response(
                            content=wav_bytes,
                            media_type="audio/wav",
                            headers={"X-Voice-Cache": "MISS"},
                        )
        except Exception:
            pass

    return Response(content=_build_silent_chime_wav(), media_type="audio/wav")
