"""
agent/llm.py — Shared ultra-fast LLM caller: Groq primary -> Gemini/Gemma fallback.
Caches unhealthy models temporarily so spikes never stall chat or LangGraph pipelines.
"""

from __future__ import annotations

import os
import re
import time
from typing import Any, Optional

import httpx

_COOLDOWN_UNTIL: dict[str, float] = {}


def _groq_models() -> list[str]:
    primary = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b").strip() or "openai/gpt-oss-120b"
    fallbacks = [
        primary,
        "openai/gpt-oss-120b",
        "openai/gpt-oss-20b",
        "qwen/qwen3.8-27b",
    ]
    now = time.time()
    seen: list[str] = []
    for m in fallbacks:
        if m not in seen and _COOLDOWN_UNTIL.get(f"groq:{m}", 0.0) <= now:
            seen.append(m)
    return seen


def _gemini_models() -> list[str]:
    primary = os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite-preview").strip() or "gemini-3.1-flash-lite-preview"
    fallbacks = [
        primary,
        "gemini-3.1-flash-lite-preview",
        "gemini-3-flash-preview",
        "gemini-flash-lite-latest",
        "gemma-4-26b-a4b-it",
    ]
    now = time.time()
    seen: list[str] = []
    for m in fallbacks:
        if m not in seen and _COOLDOWN_UNTIL.get(f"gemini:{m}", 0.0) <= now:
            seen.append(m)
    if not seen:
        seen = ["gemini-3.1-flash-lite-preview", "gemini-3-flash-preview"]
    return seen


def _clean_text(text: str) -> str:
    # Strip optional <think>...</think> reasoning blocks if a Qwen model emits them
    cleaned = re.sub(r"<think>.*?</think>", "", text, flags=re.DOTALL).strip()
    return cleaned or text.strip()


def generate_gemini_content(
    parts: list[dict[str, Any]],
    system_instruction: Optional[str] = None,
    temperature: float = 0.25,
    timeout: float = 9.0,
) -> tuple[Optional[str], Optional[str]]:
    """
    Generate LLM response.
    For text-only prompts: tries Groq first (sub-second), then falls back to Gemini.
    For multimodal inline_data prompts (e.g. audio): routes directly to Gemini.
    """
    has_media = any("inline_data" in p for p in parts)
    groq_key = os.getenv("GROQ_API_KEY", "").strip()

    if not has_media and groq_key and groq_key != "your_groq_api_key_here":
        user_text = "\n".join(str(p.get("text", "")) for p in parts if p.get("text")).strip()
        messages: list[dict[str, str]] = []
        if system_instruction:
            messages.append({"role": "system", "content": system_instruction})
        messages.append({"role": "user", "content": user_text})

        for model in _groq_models():
            try:
                resp = httpx.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={"Authorization": f"Bearer {groq_key}", "Content-Type": "application/json"},
                    json={
                        "model": model,
                        "messages": messages,
                        "temperature": temperature,
                        "max_tokens": 1500,
                    },
                    timeout=timeout,
                )
                if resp.status_code == 200:
                    msg = resp.json()["choices"][0]["message"]
                    raw = _clean_text(str(msg.get("content") or ""))
                    if raw:
                        return raw, f"groq/{model}"
                elif resp.status_code in (404, 429, 503):
                    _COOLDOWN_UNTIL[f"groq:{model}"] = time.time() + (600.0 if resp.status_code == 404 else 60.0)
            except Exception:
                _COOLDOWN_UNTIL[f"groq:{model}"] = time.time() + 30.0
                continue

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or api_key == "your_gemini_api_key_here":
        return None, None

    for model in _gemini_models():
        req_parts = list(parts)
        body: dict[str, Any] = {
            "contents": [{"parts": req_parts}],
            "generationConfig": {"temperature": temperature},
        }
        if system_instruction:
            if model.startswith("gemma"):
                req_parts = [{"text": f"Instructions:\n{system_instruction}\n\n"}] + req_parts
                body["contents"] = [{"parts": req_parts}]
            else:
                body["system_instruction"] = {"parts": [{"text": system_instruction}]}

        try:
            resp = httpx.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}",
                json=body,
                timeout=timeout,
            )
            if resp.status_code == 200:
                text = resp.json()["candidates"][0]["content"]["parts"][0]["text"].strip()
                if text:
                    return text, model
            elif resp.status_code in (404, 429, 503):
                _COOLDOWN_UNTIL[f"gemini:{model}"] = time.time() + (600.0 if resp.status_code == 404 else 120.0)
        except Exception:
            _COOLDOWN_UNTIL[f"gemini:{model}"] = time.time() + 45.0
            continue

    return None, None
