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
    selling_price: Optional[float] = None
    opening_qty: int = 0
    parchi_in_qty: int = 0
    voice_out_qty: int = 0
    sold_today: int = 0
    shelf_life_days: int = 7
    data_source: str = "parchi_ocr"
    last_synced_at: Optional[datetime] = None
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


# ---------------------------------------------------------------------------
# Paytm CSV Import & PG Webhook schemas
# ---------------------------------------------------------------------------

class PaytmCsvImportRequest(BaseModel):
    csv_text: str = Field(..., min_length=10)


class PaytmImportResult(BaseModel):
    imported_count: int
    skipped_duplicates: int
    exceptions_captured: int = 0
    total_amount: float
    source: str = "paytm_csv"
    message: str


class PaytmWebhookResponse(BaseModel):
    received: bool
    duplicate: bool = False
    txnid: str
    order_id: str
    amount: float
    status: str
    settlement_status: str
    exception_id: Optional[int] = None


# ---------------------------------------------------------------------------
# Settlement Detective schemas
# ---------------------------------------------------------------------------

class SettlementOut(BaseModel):
    id: int
    utr: Optional[str] = None
    batch_date: datetime
    gross_amount: float
    mdr_fee: float
    net_amount: float
    txn_count: int
    payment_modes: str
    status: str
    bank_account_last4: str
    expected_at: Optional[datetime] = None
    hold_reason: Optional[str] = None

    model_config = {"from_attributes": True}


class SettlementDetectiveSummary(BaseModel):
    settled_total: float
    in_transit_total: float
    on_hold_total: float
    latest_utr: Optional[str] = None
    bank_account_last4: str
    next_payout_eta: str
    summary_hi: str
    summary_en: str
    batches: List[SettlementOut]


# ---------------------------------------------------------------------------
# Grounded Gemini Chat & Voice Khata schemas
# ---------------------------------------------------------------------------

class AgentChatMessage(BaseModel):
    role: str
    text: str


class AgentChatRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=600)
    lang: str = Field(default="hi")
    history: List[AgentChatMessage] = Field(default_factory=list)


class AgentChatResponse(BaseModel):
    answer: str
    source_title: Optional[str] = None
    grounded: bool = True
    model_used: str = "gemini-flash"


class KhataEntryOut(BaseModel):
    id: int
    created_at: datetime
    customer_name: str
    customer_phone_masked: str
    amount: float
    direction: str
    item_note: Optional[str] = None
    due_days: int
    status: str
    raw_transcript: Optional[str] = None
    draft_whatsapp: str


class KhataCreateRequest(BaseModel):
    customer_name: str = Field(..., min_length=1, max_length=100)
    customer_phone: Optional[str] = None
    amount: float = Field(..., gt=0)
    direction: str = Field(default="udhar")
    item_note: Optional[str] = None
    due_days: int = Field(default=7, ge=0, le=365)


class KhataParseResponse(BaseModel):
    transcript: str
    stt_provider: str
    entry: KhataEntryOut
    draft_whatsapp: str


class KhataRemindRequest(BaseModel):
    merchant_confirmed: bool = True
    custom_body: Optional[str] = None


# ---------------------------------------------------------------------------
# Payment Exceptions & Support Ticket HITL schemas
# ---------------------------------------------------------------------------

class PaymentExceptionOut(BaseModel):
    id: int
    created_at: datetime
    txnid: str
    order_id: Optional[str] = None
    amount: float
    payment_mode: str
    exception_type: str
    reason_code: Optional[str] = None
    explanation_hi: str
    explanation_en: str
    needs_ticket: bool
    ticket_draft: Optional[str] = None
    ticket_ref: Optional[str] = None
    status: str
    source: str

    model_config = {"from_attributes": True}


class ExceptionsFeedResponse(BaseModel):
    items: List[PaymentExceptionOut]
    deflected_count: int
    actionable_count: int
    submitted_count: int


class SupportTicketSubmitRequest(BaseModel):
    merchant_confirmed: bool = True
    custom_note: Optional[str] = None


class SupportTicketSubmitResponse(BaseModel):
    success: bool
    ticket_ref: str
    exception: PaymentExceptionOut
    audit_id: int
    message: str


# ---------------------------------------------------------------------------
# Track A: Vital Perishables (Parchi OCR + Voice Bill + Closing Sync + Intelligence)
# ---------------------------------------------------------------------------

class ParchiItemParsed(BaseModel):
    sku: str
    item_name: str
    category: str
    qty: int
    unit_cost: float
    selling_price: float
    shelf_life_days: int
    expiry_date: datetime


class ParchiOcrResponse(BaseModel):
    success: bool
    ocr_provider: str
    supplier_name: str
    items_extracted: List[ParchiItemParsed]
    total_bill_amount: float
    message: str


class VoiceBillLineItem(BaseModel):
    sku: str
    item_name: str
    qty: int
    unit_price: float
    line_total: float
    remaining_stock: int


class VoiceBillResponse(BaseModel):
    transcript: str
    stt_provider: str
    customer_name: str
    is_udhar: bool
    items: List[VoiceBillLineItem]
    total_amount: float
    order_id: str
    dynamic_upi_uri: str
    message: str


class ClosingCountRequest(BaseModel):
    sku: str
    closing_qty: int = Field(..., ge=0, le=10000)
    note: Optional[str] = None


class ClosingCountResponse(BaseModel):
    sku: str
    item_name: str
    opening_qty: int
    parchi_in_qty: int
    closing_qty: int
    sold_today: int
    formula_text: str
    expiry_risk_note: str


class SkuPerformanceItem(BaseModel):
    sku: str
    name: str
    category: str
    sold_today: int
    revenue_window: float
    units_window: int
    stock_qty: int
    opening_qty: int
    parchi_in_qty: int
    data_source: str
    status_tag: str  # working | slow_or_expiry | low_stock


class PeriodTrendItem(BaseModel):
    period: str
    revenue: float
    transactions: int
    upi_share_pct: float
    parchi_in_units: int
    top_sku_name: str


class PerformanceInsightCard(BaseModel):
    id: str
    tone: str  # success | warning | accent | violet
    title_hi: str
    title_en: str
    body_hi: str
    body_en: str
    source_tag: str


class StoreIntelligenceResponse(BaseModel):
    generated_at: datetime
    data_streams: List[str]
    today_revenue: float
    yesterday_revenue: float
    peak_hour_label: str
    slow_hour_label: str
    whats_working: List[SkuPerformanceItem]
    whats_not_working: List[SkuPerformanceItem]
    monthly_trends: List[PeriodTrendItem]
    yearly_trends: List[PeriodTrendItem]
    insights: List[PerformanceInsightCard]
    tracked_perishables: List[InventoryItemOut]
