"""
routers/transactions.py — Transaction endpoints for Vyapaar AI API.
"""

from __future__ import annotations

import csv
import io
import random
from datetime import datetime, timedelta
from typing import List, Optional

from fastapi import APIRouter, Body, Depends, File, HTTPException, Query, Request, UploadFile
from sqlalchemy.orm import Session

from database import AuditLog, PaymentException, Settlement, Transaction, get_db
from guardrails.pii_masker import mask_id_for_display
from models import (
    DailySummary,
    HourlyRevenue,
    PaytmCsvImportRequest,
    PaytmImportResult,
    PaytmWebhookResponse,
    TransactionOut,
)
from analytics.anomaly import AnalyticsService

router = APIRouter(tags=["Transactions"])

SAMPLE_PAYTM_CSV = """Transaction ID,Date & Time,Order ID,Amount,Payment Mode,Status,Customer VPA,Item Note
PTM20261129001,2026-11-29 08:15:10,ORD_PTM_901,64.00,UPI,SUCCESS,rahul@okaxis,Amul Milk 500ml x2
PTM20261129002,2026-11-29 09:05:22,ORD_PTM_902,185.00,UPI,SUCCESS,priya@ptyes,Surf Excel 1Kg
PTM20261129003,2026-11-29 10:22:45,ORD_PTM_903,45.00,UPI,SUCCESS,sana@paytm,Maggi + Parle-G
PTM20261129004,2026-11-29 12:40:00,ORD_PTM_904,120.00,UPI,SUCCESS,vikram@ybl,Dairy & Bread
PTM20261129005,2026-11-29 14:18:30,ORD_PTM_905,310.00,UPI,SUCCESS,joshi@okhdfcbank,Monthly Staples
PTM20261129006,2026-11-29 15:10:05,ORD_PTM_906,90.00,UPI,FAILED,test@upi,Failed Retry
PTM20261129007,2026-11-29 16:05:12,ORD_PTM_907,210.00,UPI,PENDING,anita@okicici,Pending Bank Hold
"""


@router.get("/transactions", response_model=List[TransactionOut])
def get_transactions(
    days: int = Query(default=7, ge=1, le=365, description="Number of past days to fetch"),
    db: Session = Depends(get_db),
) -> List[TransactionOut]:
    """Return all transactions from the last *days* days, newest first."""
    cutoff = datetime.now() - timedelta(days=days)
    rows = (
        db.query(Transaction)
        .filter(Transaction.timestamp >= cutoff)
        .order_by(Transaction.timestamp.desc())
        .all()
    )
    return rows  # type: ignore[return-value]


@router.get("/transactions/summary", response_model=DailySummary)
def get_summary(db: Session = Depends(get_db)) -> DailySummary:
    """Return today's sales summary with week-over-week comparison."""
    data = AnalyticsService.get_daily_summary(db)
    return DailySummary(**data)


@router.get("/transactions/hourly", response_model=List[HourlyRevenue])
def get_hourly(db: Session = Depends(get_db)) -> List[HourlyRevenue]:
    """Return hourly revenue breakdown for today (all 24 hours)."""
    today_start = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
    today_end   = today_start + timedelta(days=1)

    rows = (
        db.query(Transaction)
        .filter(Transaction.timestamp >= today_start, Transaction.timestamp < today_end)
        .all()
    )

    hourly: dict[int, dict] = {h: {"revenue": 0.0, "transaction_count": 0} for h in range(24)}
    for t in rows:
        h = t.timestamp.hour
        hourly[h]["revenue"]           += t.amount
        hourly[h]["transaction_count"] += 1

    return [
        HourlyRevenue(hour=h, revenue=round(v["revenue"], 2), transaction_count=v["transaction_count"])
        for h, v in sorted(hourly.items())
    ]


@router.post("/transactions/simulate", response_model=TransactionOut, status_code=201)
def simulate_qr_payment(db: Session = Depends(get_db)) -> TransactionOut:
    """Insert a realistic live Paytm QR UPI transaction for real-time demo polling."""
    sample_items = [
        ("AMUL_MILK_500", "Amul Milk 500ml", 32.0),
        ("PARLE_G_80", "Parle-G 80g", 12.0),
        ("SURF_EXCEL_1K", "Surf Excel 1Kg", 185.0),
        ("MAGGI_70", "Maggi 70g", 15.0),
        ("HALDIRAM_200", "Haldiram Bhujia 200g", 60.0),
        ("COLGATE_200", "Colgate 200g", 85.0),
    ]
    sku, name, unit_price = random.choice(sample_items)
    qty = random.randint(1, 4)
    txn = Transaction(
        timestamp=datetime.now(),
        amount=round(unit_price * qty, 2),
        customer_id=f"CUST_{random.randint(1000, 9999)}",
        item_sku=sku,
        item_name=name,
        quantity=qty,
        payment_mode="UPI",
        settled=True,
        source="sim",
    )
    db.add(txn)
    db.commit()
    db.refresh(txn)
    return txn  # type: ignore[return-value]


def _parse_paytm_dt(raw: str) -> datetime:
    for fmt in (
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%dT%H:%M:%S",
        "%d-%m-%Y %H:%M:%S",
        "%d/%m/%Y %H:%M:%S",
        "%d-%m-%Y %H:%M",
        "%Y-%m-%d",
    ):
        try:
            return datetime.strptime(raw.strip(), fmt)
        except ValueError:
            continue
    return datetime.now()


def _upsert_today_intransit_settlement(db: Session, amount: float, mode: str) -> str:
    """Credit incoming real-time UPI/CSV volume into today's pending T+1 settlement batch."""
    today = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
    batch = (
        db.query(Settlement)
        .filter(Settlement.status == "in_transit", Settlement.batch_date >= today)
        .first()
    )
    if batch is None:
        batch = Settlement(
            utr=None,
            batch_date=today,
            gross_amount=round(amount, 2),
            mdr_fee=0.0,
            net_amount=round(amount, 2),
            txn_count=1,
            payment_modes=f"{mode} (0% MDR)" if mode.upper() == "UPI" else mode,
            status="in_transit",
            bank_account_last4="4821",
            expected_at=today + timedelta(days=1, hours=8),
        )
        db.add(batch)
    else:
        batch.gross_amount = round(batch.gross_amount + amount, 2)
        batch.net_amount = round(batch.net_amount + amount, 2)
        batch.txn_count += 1
    return "in_transit"


def _record_payment_exception(
    db: Session,
    txnid: str,
    order_id: str,
    amount: float,
    mode: str,
    status_val: str,
    source: str,
) -> Optional[PaymentException]:
    """Capture FAILED/FAILURE/PENDING rows into payment_exceptions with deduplication on txnid."""
    if not txnid:
        return None
    exists = db.query(PaymentException).filter(PaymentException.txnid == txnid).first()
    if exists:
        return None

    is_pending = "PENDING" in status_val
    exc_type = "pending_upi" if is_pending else "failed_upi"
    reason_code = "NPCI_PENDING_T2" if is_pending else "UPI_TXN_FAILED"
    if is_pending:
        exp_hi = f"₹{amount:,.0f} ({txnid}) बैंक कन्फर्मेशन के लिए पेंडिंग है। यदि 24 घंटे में क्लियर न हो तो नीचे से 1-टैप सपोर्ट टिकट भेजें।"
        exp_en = f"₹{amount:,.0f} ({txnid}) is stuck PENDING at customer's bank. Drafted a Paytm support escalation if not cleared in 24h."
        draft = f"Paytm Pending UPI Escalation | TXNID: {txnid} | Order: {order_id} | Amount: ₹{amount:,.2f} | Mode: {mode} | Request bank reconciliation status."
        needs_ticket = True
        exc_status = "ticket_drafted"
    else:
        exp_hi = f"₹{amount:,.0f} ({txnid}) फेल हुआ — ग्राहक के खाते से कटा होगा तो 48h में अपने-आप वापस जाएगा। सपोर्ट कॉल की ज़रूरत नहीं।"
        exp_en = f"₹{amount:,.0f} ({txnid}) failed at UPI switch — auto-reverses to customer in 48h if debited. No support call needed."
        draft = None
        needs_ticket = False
        exc_status = "explained"

    row = PaymentException(
        created_at=datetime.now(),
        txnid=txnid,
        order_id=order_id,
        amount=round(amount, 2),
        payment_mode=mode[:30],
        exception_type=exc_type,
        reason_code=reason_code,
        explanation_hi=exp_hi,
        explanation_en=exp_en,
        needs_ticket=needs_ticket,
        ticket_draft=draft,
        status=exc_status,
        source=source,
    )
    db.add(row)
    db.flush()
    return row


@router.get("/transactions/sample-paytm-csv")
def get_sample_paytm_csv() -> dict:
    """Return a realistic Paytm for Business statement CSV sample for demo import."""
    return {"filename": "paytm_business_statement_sample.csv", "csv_text": SAMPLE_PAYTM_CSV}


@router.post("/transactions/import-csv", response_model=PaytmImportResult)
async def import_paytm_csv(
    request: Request,
    file: Optional[UploadFile] = File(default=None),
    db: Session = Depends(get_db),
) -> PaytmImportResult:
    """
    Ingest a Paytm for Business statement CSV (multipart file or JSON {csv_text}).
    Deduplicates on Transaction ID, captures FAILED/PENDING into payment_exceptions,
    and credits SUCCESS rows into today's in-transit settlement batch.
    """
    csv_text = ""
    if file is not None:
        raw_bytes = await file.read()
        csv_text = raw_bytes.decode("utf-8", errors="ignore")
    else:
        try:
            body = await request.json()
            parsed = PaytmCsvImportRequest(**body)
            csv_text = parsed.csv_text
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Provide CSV file or csv_text JSON: {exc}") from exc

    reader = csv.DictReader(io.StringIO(csv_text.strip()))
    if not reader.fieldnames:
        raise HTTPException(status_code=400, detail="Empty or invalid CSV header")

    imported = 0
    skipped = 0
    exceptions_captured = 0
    total_amt = 0.0

    for row in reader:
        norm = {k.strip().lower(): (v or "").strip() for k, v in row.items() if k}
        status_val = norm.get("status", "SUCCESS").upper()
        ext_id = (
            norm.get("transaction id")
            or norm.get("txnid")
            or norm.get("order id")
            or norm.get("orderid")
            or ""
        )
        order_id = norm.get("order id") or norm.get("orderid") or ext_id
        raw_amt = norm.get("amount") or norm.get("transaction amount") or norm.get("txnamount") or "0"
        raw_amt = raw_amt.replace("₹", "").replace(",", "").strip()
        try:
            amt = float(raw_amt)
        except ValueError:
            skipped += 1
            continue
        if amt <= 0:
            skipped += 1
            continue
        mode = norm.get("payment mode") or norm.get("paymentmode") or "UPI"

        if status_val in {"FAILURE", "FAILED", "CANCELLED", "PENDING"}:
            exc_row = _record_payment_exception(
                db=db,
                txnid=ext_id or f"PTM_EXC_{int(datetime.now().timestamp())}",
                order_id=order_id,
                amount=amt,
                mode=mode,
                status_val=status_val,
                source="paytm_csv",
            )
            if exc_row is not None:
                exceptions_captured += 1
            else:
                skipped += 1
            continue

        if ext_id:
            exists = db.query(Transaction).filter(Transaction.external_txn_id == ext_id).first()
            if exists:
                skipped += 1
                continue

        ts_raw = norm.get("date & time") or norm.get("date") or norm.get("timestamp") or norm.get("txndate") or ""
        ts = _parse_paytm_dt(ts_raw) if ts_raw else datetime.now()
        item_note = norm.get("item note") or norm.get("remarks") or "Paytm QR Payment"

        txn = Transaction(
            timestamp=ts,
            amount=round(amt, 2),
            customer_id=f"PTM_{abs(hash(norm.get('customer vpa', ext_id or str(amt)))) % 9000 + 1000}",
            item_sku="PAYTM_CSV_TXN",
            item_name=item_note[:100],
            quantity=1,
            payment_mode=mode[:30],
            settled=False,
            external_txn_id=ext_id or None,
            source="paytm_csv",
        )
        db.add(txn)
        _upsert_today_intransit_settlement(db, amt, mode)
        imported += 1
        total_amt += amt

    if imported > 0 or exceptions_captured > 0:
        db.add(
            AuditLog(
                timestamp=datetime.now(),
                action_type="paytm_csv_import",
                masked_id=f"CSV-***-{imported:03d}",
                details=f"Imported {imported} Paytm rows (₹{total_amt:,.0f}); captured {exceptions_captured} FAILED/PENDING exceptions.",
                status="done",
                executed_by="merchant",
                proposed_action="paytm_csv_import",
                confirmed_action=f"{imported} success, {exceptions_captured} exceptions",
            )
        )
    db.commit()

    return PaytmImportResult(
        imported_count=imported,
        skipped_duplicates=skipped,
        exceptions_captured=exceptions_captured,
        total_amount=round(total_amt, 2),
        source="paytm_csv",
        message=(
            f"Imported {imported} Paytm txns (₹{total_amt:,.0f}) + {exceptions_captured} FAILED/PENDING caught."
            if (imported or exceptions_captured)
            else f"No new rows imported ({skipped} duplicates skipped)."
        ),
    )


@router.post("/webhooks/paytm", response_model=PaytmWebhookResponse)
async def paytm_pg_webhook(
    request: Request,
    db: Session = Depends(get_db),
) -> PaytmWebhookResponse:
    """
    Paytm PG test-mode server-to-server webhook endpoint.
    Captures SUCCESS into transactions + in-transit settlement, and FAILED/PENDING into payment_exceptions.
    """
    ctype = (request.headers.get("content-type") or "").lower()
    if "application/json" in ctype:
        payload = await request.json()
    else:
        form = await request.form()
        payload = dict(form)

    txnid = str(payload.get("TXNID") or f"PTM_WH_{int(datetime.now().timestamp())}")
    order_id = str(payload.get("ORDERID") or f"ORD_{random.randint(10000, 99999)}")
    status_val = str(payload.get("STATUS") or "TXN_SUCCESS").upper()
    mode = str(payload.get("PAYMENTMODE") or "UPI")
    item_note = str(payload.get("ITEM_NAME") or f"Paytm PG · {order_id}")

    try:
        amount = float(str(payload.get("TXNAMOUNT") or "0").replace(",", ""))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid TXNAMOUNT") from exc
    if amount <= 0:
        raise HTTPException(status_code=400, detail="TXNAMOUNT must be positive")

    existing = db.query(Transaction).filter(Transaction.external_txn_id == txnid).first()
    existing_exc = db.query(PaymentException).filter(PaymentException.txnid == txnid).first()
    if existing or existing_exc:
        return PaytmWebhookResponse(
            received=True,
            duplicate=True,
            txnid=txnid,
            order_id=order_id,
            amount=existing.amount if existing else existing_exc.amount,
            status=status_val,
            settlement_status="in_transit" if existing else existing_exc.status,
            exception_id=existing_exc.id if existing_exc else None,
        )

    settlement_status = "in_transit"
    exception_id: Optional[int] = None
    if status_val in {"TXN_SUCCESS", "SUCCESS"}:
        ts_raw = str(payload.get("TXNDATE") or "")
        ts = _parse_paytm_dt(ts_raw) if ts_raw else datetime.now()
        txn = Transaction(
            timestamp=ts,
            amount=round(amount, 2),
            customer_id=f"PG_{abs(hash(order_id)) % 9000 + 1000}",
            item_sku="PAYTM_PG_QR",
            item_name=item_note[:100],
            quantity=1,
            payment_mode=mode[:30],
            settled=False,
            external_txn_id=txnid,
            source="paytm_webhook",
        )
        db.add(txn)
        settlement_status = _upsert_today_intransit_settlement(db, amount, mode)
        db.add(
            AuditLog(
                timestamp=datetime.now(),
                action_type="paytm_webhook",
                masked_id=mask_id_for_display(txnid),
                details=f"Paytm PG webhook TXN_SUCCESS ₹{amount:,.0f} ({mode}) queued for T+1 settlement.",
                status="done",
                executed_by="system",
                proposed_action=order_id,
                confirmed_action=txnid,
            )
        )
        db.commit()
    else:
        exc_row = _record_payment_exception(
            db=db,
            txnid=txnid,
            order_id=order_id,
            amount=amount,
            mode=mode,
            status_val=status_val,
            source="paytm_webhook",
        )
        exception_id = exc_row.id if exc_row else None
        settlement_status = exc_row.status if exc_row else "explained"
        db.commit()

    return PaytmWebhookResponse(
        received=True,
        duplicate=False,
        txnid=txnid,
        order_id=order_id,
        amount=round(amount, 2),
        status=status_val,
        settlement_status=settlement_status,
        exception_id=exception_id,
    )
