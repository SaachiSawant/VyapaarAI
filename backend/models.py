"""
models.py — Pydantic v2 request/response schemas for Vyapaar AI API.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, List, Optional

from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# Transaction schemas
# ---------------------------------------------------------------------------

class TransactionOut(BaseModel):
    id: int
    timestamp: datetime
    amount: float
    customer_id: str
    item_sku: str
    item_name: str
    quantity: int
    payment_mode: str
    settled: bool

    model_config = {"from_attributes": True}


class HourlyRevenue(BaseModel):
    hour: int
    revenue: float
    transaction_count: int


class DailySummary(BaseModel):
    date: str
    revenue: float
    revenue_last_week_same_day: float
    revenue_change_pct: float
    customers: int
    transaction_count: int
    top_sku: str
    top_sku_name: str
    top_sku_revenue: float
    slow_hours: List[int]
    alerts: List[str]


# ---------------------------------------------------------------------------
# Inventory schemas
# ---------------------------------------------------------------------------

class InventoryItemOut(BaseModel):
    id: int
    sku: str
    name: str
    category: str
    stock_qty: int
    unit_cost: float
    expiry_date: Optional[datetime] = None
    supplier_name: Optional[str] = None
    supplier_phone: Optional[str] = None
    reorder_level: int

    model_config = {"from_attributes": True}


class InventoryAlert(BaseModel):
    sku: str
    name: str
    alert_type: str          # "low_stock" | "near_expiry" | "out_of_stock"
    current_stock: int
    reorder_level: int
    expiry_date: Optional[datetime] = None
    supplier_name: Optional[str] = None
    supplier_phone: Optional[str] = None
    message: str


# ---------------------------------------------------------------------------
# Campaign schemas
# ---------------------------------------------------------------------------

class CampaignCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    discount_pct: float = Field(..., ge=1.0, le=90.0)
    target_segment: str = Field(..., description="e.g. 'all_customers', 'top_buyers', 'lapsed_7d'")
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    estimated_reach: int = Field(default=0, ge=0)


class CampaignOut(BaseModel):
    id: int
    created_at: datetime
    title: str
    discount_pct: float
    target_segment: str
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    estimated_reach: int
    status: str
    estimated_redemptions: Optional[int] = None

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Audit log schemas
# ---------------------------------------------------------------------------

class AuditLogOut(BaseModel):
    id: int
    timestamp: datetime
    action_type: str
    masked_id: Optional[str] = None
    details: Optional[str] = None
    status: str
    executed_by: str
    proposed_action: Optional[str] = None
    confirmed_action: Optional[str] = None

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# WhatsApp schemas
# ---------------------------------------------------------------------------

class WhatsAppSendRequest(BaseModel):
    to: Optional[str] = Field(default=None, description="WhatsApp number in E.164 format; defaults to MERCHANT_WHATSAPP")
    body: str = Field(..., min_length=1, max_length=1600)
    context: Optional[str] = Field(default=None, description="Optional context tag for audit log")


class WhatsAppSendResponse(BaseModel):
    success: bool
    message_sid: Optional[str] = None
    simulated: bool = False
    body_preview: str


# ---------------------------------------------------------------------------
# Agent / LangGraph schemas
# ---------------------------------------------------------------------------

class AgentRequest(BaseModel):
    merchant_id: str = Field(default="merchant_001")
    context_note: Optional[str] = Field(default=None, description="Optional merchant note to include")


class ProposedAction(BaseModel):
    action_type: str           # "launch_offer" | "draft_reorder" | "generate_credit_file"
    reasoning: str
    details: dict[str, Any]
    risk_level: str = "low"   # "low" | "medium" | "high"


class AgentResponse(BaseModel):
    insight: str
    proposed_actions: List[ProposedAction]
    pending_approval: bool = True
    run_id: Optional[str] = None


class ActionApproval(BaseModel):
    action_type: str
    action_data: dict[str, Any] = Field(default_factory=dict)
    merchant_confirmed: bool = True
    audit_id: Optional[int] = None


class ActionDismiss(BaseModel):
    audit_id: Optional[int] = None
    action_type: Optional[str] = None


class ActionResult(BaseModel):
    success: bool
    action_type: str
    result: dict[str, Any]
    audit_id: Optional[int] = None
    message: str


# ---------------------------------------------------------------------------
# Credit report schemas
# ---------------------------------------------------------------------------

class CreditChecklistItem(BaseModel):
    label: str
    passed: bool
    detail: str


class MonthlyCashFlow(BaseModel):
    month: str         # e.g. "Sep 2026"
    revenue: float
    transactions: int
    avg_daily: float


class CreditReport(BaseModel):
    score: int = Field(..., ge=0, le=100)
    grade: str                        # "A", "B", "C", "D"
    loan_limit: float                 # Estimated in INR
    checklist: List[CreditChecklistItem]
    cash_flow: List[MonthlyCashFlow]
    total_90d_revenue: float
    avg_daily_revenue: float
    consistency_score: float          # 0.0 – 1.0
    generated_at: datetime
