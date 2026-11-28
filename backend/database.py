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
)
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

load_dotenv()

DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./vyapaar.db")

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


class InventoryItem(Base):
    __tablename__ = "inventory"

    id = Column(Integer, primary_key=True, index=True)
    sku = Column(String(50), unique=True, nullable=False, index=True)
    name = Column(String(100), nullable=False)
    category = Column(String(50), nullable=False)
    stock_qty = Column(Integer, nullable=False, default=0)
    unit_cost = Column(Float, nullable=False)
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


def create_tables() -> None:
    """Create all tables (safe to call repeatedly — no-op if tables exist)."""
    Base.metadata.create_all(bind=engine)
