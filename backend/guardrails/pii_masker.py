"""
guardrails/pii_masker.py — Regex-based PII masking before data is sent to LLM.
No external service dependencies — pure Python re.
"""

from __future__ import annotations

import re

# (pattern, replacement) pairs applied in order
PII_PATTERNS: list[tuple[str, str]] = [
    (r'\b[6-9]\d{9}\b',                        '[PHONE_NUMBER]'),   # Indian mobile numbers
    (r'\b[\w.-]+@(?:ptyes|ok\w+|ybl|paytm|axl|ibl|upi)\b', '[UPI_ID]'),  # UPI handles with dots/hyphens
    (r'\b[\w.-]+@[\w.-]+\.[a-z]{2,}\b',        '[EMAIL]'),          # Email addresses
    (r'\bCUST_\d+\b',                          '[CUSTOMER_ID]'),    # Internal customer IDs
    (r'\b[A-Z]{5}[0-9]{4}[A-Z]\b',             '[PAN]'),            # PAN card: ABCDE1234F
    (r'\b\d{12}\b',                            '[AADHAAR]'),        # 12-digit Aadhaar
]


def mask_pii(text: str) -> str:
    """Mask all detected PII from *text* before sending to any external LLM.

    Applies regex substitutions in order; returns the sanitised string.
    Does NOT mutate the original — always returns a new string.
    """
    masked = text
    for pattern, replacement in PII_PATTERNS:
        masked = re.sub(pattern, replacement, masked)
    return masked


def mask_id_for_display(id_str: str) -> str:
    """Return a display-safe masked version of an ID.

    Example: "UPI123456789" → "UPI-***-6789"
    If the string is 6 chars or fewer it is replaced entirely with '***'.
    """
    if len(id_str) > 6:
        return id_str[:3] + '-***-' + id_str[-4:]
    return '***'
