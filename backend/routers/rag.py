"""
routers/rag.py — Lightweight policy & GST/lending checklist RAG Q&A endpoint.
Uses pure-Python TF-IDF cosine similarity over curated Paytm merchant & GST docs.
"""

from __future__ import annotations

import math
import re
from collections import Counter

from fastapi import APIRouter
from pydantic import BaseModel, Field

router = APIRouter(tags=["Copilot RAG"])

POLICY_DOCS = [
    {
        "id": "paytm_settlement",
        "title": "Paytm for Business UPI Settlement Policy",
        "content": (
            "UPI QR payments settle directly into the merchant's linked bank account at 0% MDR. "
            "Standard next-day settlement occurs by 8 AM; Instant Settlement is available up to ₹50,000/day "
            "for verified kirana merchants."
        ),
    },
    {
        "id": "gst_3b",
        "title": "GST-3B & Composition Scheme Checklist for Kirana Stores",
        "content": (
            "Merchants with annual turnover up to ₹1.5 crore can opt for the GST Composition Scheme (1% tax). "
            "Regular GST merchants must file GSTR-3B monthly by the 20th. Keep digital UPI invoices and "
            "supplier purchase bills ready for input tax credit reconciliation."
        ),
    },
    {
        "id": "working_capital",
        "title": "Paytm Business Working Capital Loan Eligibility",
        "content": (
            "Working capital loans from ₹50,000 to ₹5,00,000 require at least 60 active trading days in the last 90 days, "
            "consistent daily UPI settlements, zero recent defaults, and a 90-day cash-flow statement PDF plus GST-3B summary."
        ),
    },
    {
        "id": "guardrails",
        "title": "Vyapaar AI Privacy & Human-in-the-Loop Policy",
        "content": (
            "All customer phone numbers, UPI IDs, PAN, and Aadhaar numbers are masked before leaving the store database. "
            "No promotional offer, WhatsApp supplier order, support ticket, or credit file is sent without explicit 1-tap merchant confirmation."
        ),
    },
    {
        "id": "disputes_failures",
        "title": "Paytm Failed UPI, Pending Txns & Dispute Resolution",
        "content": (
            "Failed UPI (U30/bank timeout) never credits the merchant; if debited from the customer, NPCI auto-reverses it in 48 hours without a support call. "
            "Pending UPI older than 24h or customer chargeback disputes require a structured merchant support ticket with TXNID and Order ID."
        ),
    },
]

_STOP_WORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "has",
    "in", "is", "it", "of", "on", "or", "that", "the", "to", "was", "what",
    "which", "with", "how", "can", "my",
}


def _tokenize(text: str) -> list[str]:
    tokens = re.findall(r"[a-z0-9]+", text.lower())
    return [t for t in tokens if t not in _STOP_WORDS]


def _build_tfidf_index(docs: list[dict]) -> tuple[list[dict[str, float]], dict[str, float]]:
    tokenized = [_tokenize(f"{d['title']} {d['content']}") for d in docs]
    n_docs = len(docs)
    df: Counter[str] = Counter()
    for toks in tokenized:
        df.update(set(toks))

    idf = {term: math.log((1 + n_docs) / (1 + freq)) + 1.0 for term, freq in df.items()}
    vectors: list[dict[str, float]] = []
    for toks in tokenized:
        tf = Counter(toks)
        total = max(len(toks), 1)
        vec = {term: (cnt / total) * idf.get(term, 1.0) for term, cnt in tf.items()}
        vectors.append(vec)
    return vectors, idf


_DOC_VECTORS, _IDF = _build_tfidf_index(POLICY_DOCS)


def _cosine(v1: dict[str, float], v2: dict[str, float]) -> float:
    common = set(v1.keys()) & set(v2.keys())
    if not common:
        return 0.0
    dot = sum(v1[k] * v2[k] for k in common)
    n1 = math.sqrt(sum(val * val for val in v1.values()))
    n2 = math.sqrt(sum(val * val for val in v2.values()))
    if n1 == 0.0 or n2 == 0.0:
        return 0.0
    return dot / (n1 * n2)


class CopilotQuestion(BaseModel):
    question: str = Field(..., min_length=2, max_length=500)


@router.post("/copilot/ask")
def ask_copilot(payload: CopilotQuestion) -> dict:
    """Answer merchant questions about Paytm policies, GST, and working capital loans via TF-IDF RAG."""
    q_tokens = _tokenize(payload.question)
    tf = Counter(q_tokens)
    total = max(len(q_tokens), 1)
    q_vec = {term: (cnt / total) * _IDF.get(term, 1.0) for term, cnt in tf.items()}

    scores = [_cosine(q_vec, d_vec) for d_vec in _DOC_VECTORS]
    best_idx = max(range(len(scores)), key=lambda i: scores[i])
    best_doc = POLICY_DOCS[best_idx]

    return {
        "answer": best_doc["content"],
        "source_title": best_doc["title"],
        "source_id": best_doc["id"],
        "confidence": round(scores[best_idx], 3),
    }
