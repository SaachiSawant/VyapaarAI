"""
routers/audit.py — Audit log endpoints for Vyapaar AI API.
"""

from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database import AuditLog, get_db
from models import AuditLogOut

router = APIRouter(tags=["Audit"])


@router.get("/audit", response_model=List[AuditLogOut])
def get_audit_logs(db: Session = Depends(get_db)) -> List[AuditLogOut]:
    """Return all audit log entries, newest first."""
    logs = (
        db.query(AuditLog)
        .order_by(AuditLog.timestamp.desc())
        .all()
    )
    return logs  # type: ignore[return-value]
