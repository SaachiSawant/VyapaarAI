"""
database.py — SQLAlchemy setup with SQLite for Vyapaar AI backend.
Defines all ORM models and provides get_db() dependency + create_tables().
"""

from __future__ import annotations

import os
from datetime import datetime
from typing import Generator

from dotenv import load_dotenv
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    Integer,
    String,
    Text,
    create_engine,
    text,
)
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

load_dotenv()

DATABASE_URL: str = os.getenv(
    "DATABASE_URL",
    "sqlite:////tmp/vyapaar.db" if os.getenv("VERCEL") else "sqlite:///./vyapaar.db",
)

# SQLite specific: allow connections from multiple threads (needed by FastAPI)
connect_args: dict = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(DATABASE_URL, connect_args=connect_args, echo=False)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


# ---------------------------------------------------------------------------
# ORM Models
# ---------------------------------------------------------------------------

class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime, nullable=False, default=datetime.utcnow)
    amount = Column(Float, nullable=False)
    customer_id = Column(String(50), nullable=False)
    item_sku = Column(String(50), nullable=False)
    item_name = Column(String(100), nullable=False)
    quantity = Column(Integer, nullable=False, default=1)
    payment_mode = Column(String(30), nullable=False, default="UPI")
    settled = Column(Boolean, nullable=False, default=True)
    external_txn_id = Column(String(80), nullable=True, index=True)
    source = Column(String(30), nullable=False, default="seed")


class InventoryItem(Base):
    __tablename__ = "inventory"

    id = Column(Integer, primary_key=True, index=True)
    sku = Column(String(50), unique=True, nullable=False, index=True)
    name = Column(String(100), nullable=False)
    category = Column(String(50), nullable=False)
    stock_qty = Column(Integer, nullable=False, default=0)
    unit_cost = Column(Float, nullable=False)
    selling_price = Column(Float, nullable=True)
    opening_qty = Column(Integer, nullable=False, default=0)
    parchi_in_qty = Column(Integer, nullable=False, default=0)
    voice_out_qty = Column(Integer, nullable=False, default=0)
    sold_today = Column(Integer, nullable=False, default=0)
    shelf_life_days = Column(Integer, nullable=False, default=7)
    data_source = Column(String(40), nullable=False, default="parchi_ocr")
    last_synced_at = Column(DateTime, nullable=True)
    expiry_date = Column(DateTime, nullable=True)
    supplier_name = Column(String(100), nullable=True)
    supplier_phone = Column(String(15), nullable=True)
    reorder_level = Column(Integer, nullable=False, default=20)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime, nullable=False, default=datetime.utcnow)
    action_type = Column(String(50), nullable=False)
    masked_id = Column(String(100), nullable=True)
    details = Column(Text, nullable=True)
    status = Column(String(20), nullable=False, default="pending")  # pending | done | rejected
    executed_by = Column(String(50), nullable=False, default="merchant")
    proposed_action = Column(Text, nullable=True)
    confirmed_action = Column(Text, nullable=True)


class Campaign(Base):
    __tablename__ = "campaigns"

    id = Column(Integer, primary_key=True, index=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    title = Column(String(200), nullable=False)
    discount_pct = Column(Float, nullable=False)
    target_segment = Column(String(100), nullable=False)
    start_time = Column(DateTime, nullable=True)
    end_time = Column(DateTime, nullable=True)
    estimated_reach = Column(Integer, nullable=False, default=0)
    status = Column(String(20), nullable=False, default="active")  # active | completed | cancelled


class CreditDoc(Base):
    __tablename__ = "credit_docs"

    id = Column(Integer, primary_key=True, index=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    doc_type = Column(String(50), nullable=False, default="cashflow_pdf")
    file_path = Column(String(300), nullable=True)
    period_start = Column(DateTime, nullable=True)
    period_end = Column(DateTime, nullable=True)
    total_revenue = Column(Float, nullable=True)
    avg_daily = Column(Float, nullable=True)


class Settlement(Base):
    __tablename__ = "settlements"

    id = Column(Integer, primary_key=True, index=True)
    utr = Column(String(60), nullable=True, index=True)
    batch_date = Column(DateTime, nullable=False, default=datetime.utcnow)
    gross_amount = Column(Float, nullable=False)
    mdr_fee = Column(Float, nullable=False, default=0.0)
    net_amount = Column(Float, nullable=False)
    txn_count = Column(Integer, nullable=False, default=0)
    payment_modes = Column(String(80), nullable=False, default="UPI (0% MDR)")
    status = Column(String(20), nullable=False, default="settled")  # settled | in_transit | on_hold
    bank_account_last4 = Column(String(8), nullable=False, default="4821")
    expected_at = Column(DateTime, nullable=True)
    hold_reason = Column(String(250), nullable=True)


class KhataEntry(Base):
    __tablename__ = "khata_entries"

    id = Column(Integer, primary_key=True, index=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    customer_name = Column(String(100), nullable=False)
    customer_phone = Column(String(20), nullable=True)
    amount = Column(Float, nullable=False)
    direction = Column(String(20), nullable=False, default="udhar")  # udhar | jama
    item_note = Column(String(200), nullable=True)
    due_days = Column(Integer, nullable=False, default=7)
    status = Column(String(20), nullable=False, default="pending")  # pending | reminded | settled
    raw_transcript = Column(Text, nullable=True)
    reminded_at = Column(DateTime, nullable=True)


class PaymentException(Base):
    __tablename__ = "payment_exceptions"

    id = Column(Integer, primary_key=True, index=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    txnid = Column(String(80), nullable=False, index=True)
    order_id = Column(String(80), nullable=True)
    amount = Column(Float, nullable=False)
    payment_mode = Column(String(30), nullable=False, default="UPI")
    exception_type = Column(String(30), nullable=False)  # failed_upi | pending_upi | refund | dispute
    reason_code = Column(String(80), nullable=True)
    explanation_hi = Column(Text, nullable=False)
    explanation_en = Column(Text, nullable=False)
    needs_ticket = Column(Boolean, nullable=False, default=False)
    ticket_draft = Column(Text, nullable=True)
    ticket_ref = Column(String(40), nullable=True)
    status = Column(String(20), nullable=False, default="explained")  # explained | ticket_drafted | ticket_submitted
    source = Column(String(30), nullable=False, default="seed")


class StockLedgerEvent(Base):
    __tablename__ = "stock_ledger_events"

    id = Column(Integer, primary_key=True, index=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    sku = Column(String(50), nullable=False, index=True)
    item_name = Column(String(100), nullable=False)
    event_type = Column(String(30), nullable=False)  # parchi_in | voice_bill_out | closing_count
    qty_delta = Column(Integer, nullable=False, default=0)
    opening_snapshot = Column(Integer, nullable=False, default=0)
    parchi_snapshot = Column(Integer, nullable=False, default=0)
    closing_snapshot = Column(Integer, nullable=True)
    sold_computed = Column(Integer, nullable=True)
    amount_inr = Column(Float, nullable=False, default=0.0)
    source = Column(String(40), nullable=False, default="parchi_ocr")
    raw_note = Column(Text, nullable=True)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency that yields a DB session and always closes it."""
    db: Session = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _migrate_sqlite_columns() -> None:
    """Safely add new columns to pre-existing SQLite tables without losing seeded data."""
    if not DATABASE_URL.startswith("sqlite"):
        return
    with engine.begin() as conn:
        cols = {row[1] for row in conn.execute(text("PRAGMA table_info(transactions)")).fetchall()}
        if cols:
            if "external_txn_id" not in cols:
                conn.execute(text("ALTER TABLE transactions ADD COLUMN external_txn_id VARCHAR(80)"))
            if "source" not in cols:
                conn.execute(text("ALTER TABLE transactions ADD COLUMN source VARCHAR(30) DEFAULT 'seed'"))

        inv_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(inventory)")).fetchall()}
        if inv_cols:
            inv_adds = [
                ("selling_price", "FLOAT"),
                ("opening_qty", "INTEGER DEFAULT 0"),
                ("parchi_in_qty", "INTEGER DEFAULT 0"),
                ("voice_out_qty", "INTEGER DEFAULT 0"),
                ("sold_today", "INTEGER DEFAULT 0"),
                ("shelf_life_days", "INTEGER DEFAULT 7"),
                ("data_source", "VARCHAR(40) DEFAULT 'parchi_ocr'"),
                ("last_synced_at", "DATETIME"),
            ]
            for col_name, col_def in inv_adds:
                if col_name not in inv_cols:
                    conn.execute(text(f"ALTER TABLE inventory ADD COLUMN {col_name} {col_def}"))


def ensure_seed_extensions() -> None:
    """Populate settlements and khata_entries once if empty on an existing DB."""
    from datetime import timedelta
    db = SessionLocal()
    try:
        now = datetime.now()
        today = now.replace(hour=0, minute=0, second=0, microsecond=0)
        if db.query(Settlement).count() == 0:
            db.add_all([
                Settlement(
                    utr="AXISN2611269014",
                    batch_date=today - timedelta(days=3),
                    gross_amount=14280.0,
                    mdr_fee=0.0,
                    net_amount=14280.0,
                    txn_count=198,
                    payment_modes="UPI (0% MDR)",
                    status="settled",
                    bank_account_last4="4821",
                    expected_at=today - timedelta(days=2, hours=-8),
                ),
                Settlement(
                    utr="AXISN2611278831",
                    batch_date=today - timedelta(days=2),
                    gross_amount=15940.0,
                    mdr_fee=0.0,
                    net_amount=15940.0,
                    txn_count=221,
                    payment_modes="UPI (0% MDR)",
                    status="settled",
                    bank_account_last4="4821",
                    expected_at=today - timedelta(days=1, hours=-8),
                ),
                Settlement(
                    utr="AXISN2611287742",
                    batch_date=today - timedelta(days=1),
                    gross_amount=11470.0,
                    mdr_fee=0.0,
                    net_amount=11470.0,
                    txn_count=176,
                    payment_modes="UPI (0% MDR)",
                    status="settled",
                    bank_account_last4="4821",
                    expected_at=today + timedelta(hours=8),
                ),
                Settlement(
                    utr=None,
                    batch_date=today,
                    gross_amount=11607.0,
                    mdr_fee=0.0,
                    net_amount=11607.0,
                    txn_count=184,
                    payment_modes="UPI (0% MDR)",
                    status="in_transit",
                    bank_account_last4="4821",
                    expected_at=today + timedelta(days=1, hours=8),
                ),
                Settlement(
                    utr=None,
                    batch_date=today - timedelta(days=1),
                    gross_amount=1240.0,
                    mdr_fee=18.6,
                    net_amount=1221.4,
                    txn_count=3,
                    payment_modes="RuPay Card / Wallet",
                    status="on_hold",
                    bank_account_last4="4821",
                    expected_at=today + timedelta(days=1, hours=11),
                    hold_reason="T+1 Card & Wallet clearing cycle (1.5% MDR deducted); auto-releases tomorrow 11 AM.",
                ),
            ])
        if db.query(KhataEntry).count() == 0:
            db.add_all([
                KhataEntry(
                    created_at=today - timedelta(days=9),
                    customer_name="Sharma ji",
                    customer_phone="9876543210",
                    amount=840.0,
                    direction="udhar",
                    item_note="Aashirvaad Atta 10kg + Fortune Oil",
                    due_days=9,
                    status="pending",
                    raw_transcript="Sharma ji ko 840 rupaye udhar atta aur tel",
                ),
                KhataEntry(
                    created_at=today - timedelta(days=5),
                    customer_name="Verma Aunty",
                    customer_phone="9811223344",
                    amount=420.0,
                    direction="udhar",
                    item_note="Amul Milk + Paneer + Bread",
                    due_days=5,
                    status="pending",
                    raw_transcript="Verma aunty 420 milk paneer bread udhar",
                ),
                KhataEntry(
                    created_at=today - timedelta(days=2),
                    customer_name="Gupta ji (Tailor)",
                    customer_phone="9899887766",
                    amount=1250.0,
                    direction="udhar",
                    item_note="Monthly ration groceries",
                    due_days=2,
                    status="pending",
                    raw_transcript="Gupta tailor ko 1250 monthly ration udhar",
                ),
            ])
        if db.query(PaymentException).count() == 0:
            db.add_all([
                PaymentException(
                    created_at=now - timedelta(hours=3),
                    txnid="PTM_FAIL_108",
                    order_id="ORD_FAIL_108",
                    amount=90.0,
                    payment_mode="UPI",
                    exception_type="failed_upi",
                    reason_code="BANK_TIMEOUT_U30",
                    explanation_hi="ग्राहक के बैंक सर्वर से टाइमआउट (U30) हुआ — आपके खाते में पैसे नहीं आए। अगर ग्राहक के पैसे कटे हैं तो 48 घंटे में लौट जाएँगे; सपोर्ट कॉल की ज़रूरत नहीं।",
                    explanation_en="Customer bank server timed out (UPI U30) — not credited to your account. If debited, auto-reverses to customer in 48h; no support call needed.",
                    needs_ticket=False,
                    ticket_draft=None,
                    status="explained",
                    source="seed",
                ),
                PaymentException(
                    created_at=now - timedelta(hours=5),
                    txnid="PTM_REF_219",
                    order_id="ORD_REF_219",
                    amount=320.0,
                    payment_mode="UPI",
                    exception_type="refund",
                    reason_code="DUPLICATE_AUTO_REVERSAL",
                    explanation_hi="ग्राहक के एक ही ऑर्डर पर दो बार ₹320 कटे थे, इसलिए ₹320 का ऑटो-रिफंड हुआ है — आपकी असली बिक्री पूरी सुरक्षित है।",
                    explanation_en="Duplicate ₹320 debit on a single order was auto-reversed to the customer — your valid ₹320 sale remains settled.",
                    needs_ticket=False,
                    ticket_draft=None,
                    status="explained",
                    source="seed",
                ),
                PaymentException(
                    created_at=now - timedelta(hours=2),
                    txnid="PTM_DSP_402",
                    order_id="ORD_DSP_402",
                    amount=640.0,
                    payment_mode="UPI",
                    exception_type="dispute",
                    reason_code="CUSTOMER_DISPUTE_HOLD",
                    explanation_hi="ग्राहक ने ₹640 के किराना भुगतान पर गलती से विवाद (dispute) दर्ज किया है। Paytm सपोर्ट के लिए सबूत और टिकट तैयार है — आपकी हाँ के बाद भेजा जाएगा।",
                    explanation_en="Customer raised an unrecognized-charge dispute on ₹640 grocery payment. Evidence & Paytm support ticket are drafted for your 1-tap approval.",
                    needs_ticket=True,
                    ticket_draft="Paytm Merchant Dispute Response | TXNID: PTM_DSP_402 | Order: ORD_DSP_402 | Amount: ₹640.00 | Store: Laxmi Kirana (Karol Bagh) | Evidence: Counter UPI QR delivery completed; merchant requests release of ₹640 hold.",
                    status="ticket_drafted",
                    source="seed",
                ),
            ])
        if db.query(StockLedgerEvent).count() == 0:
            # Backfill initial vital perishable parchi baseline so every tracked SKU has an auditable source
            milk = db.query(InventoryItem).filter(InventoryItem.sku == "AMUL_MILK_500").first()
            if milk is not None:
                milk.opening_qty = 0
                milk.parchi_in_qty = 60
                milk.voice_out_qty = 12
                milk.sold_today = 12
                milk.selling_price = 32.0
                milk.shelf_life_days = 2
                milk.data_source = "parchi_ocr"
                milk.last_synced_at = now - timedelta(hours=4)
                db.add(
                    StockLedgerEvent(
                        created_at=today + timedelta(hours=6, minutes=15),
                        sku=milk.sku,
                        item_name=milk.name,
                        event_type="parchi_in",
                        qty_delta=60,
                        opening_snapshot=0,
                        parchi_snapshot=60,
                        amount_inr=60 * milk.unit_cost,
                        source="parchi_ocr",
                        raw_note="Morning Amul Distributor paper parchi (60 units, T+2d expiry)",
                    )
                )
            for item in db.query(InventoryItem).all():
                if item.selling_price is None:
                    item.selling_price = round(item.unit_cost * 1.15, 2)
                if item.sku != "AMUL_MILK_500" and item.parchi_in_qty == 0:
                    item.parchi_in_qty = item.stock_qty
                    item.data_source = "parchi_ocr"
            db.add(
                StockLedgerEvent(
                    created_at=today + timedelta(hours=7, minutes=10),
                    sku="BRIT_MARIE_75",
                    item_name="Britannia Marie 75g",
                    event_type="parchi_in",
                    qty_delta=24,
                    opening_snapshot=0,
                    parchi_snapshot=24,
                    amount_inr=288.0,
                    source="parchi_ocr",
                    raw_note="Morning Britannia Distributor bill batch",
                )
            )
        db.commit()
    finally:
        db.close()


def create_tables() -> None:
    """Create all tables and safely apply lightweight SQLite migrations."""
    Base.metadata.create_all(bind=engine)
    _migrate_sqlite_columns()
    ensure_seed_extensions()
