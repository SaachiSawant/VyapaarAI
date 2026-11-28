"""
routers/inventory.py — Inventory endpoints for Vyapaar AI API.
"""

from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database import InventoryItem as InventoryORM, get_db
from models import InventoryAlert, InventoryItemOut
from analytics.anomaly import AnalyticsService

router = APIRouter(tags=["Inventory"])


@router.get("/inventory", response_model=List[InventoryItemOut])
def get_inventory(db: Session = Depends(get_db)) -> List[InventoryItemOut]:
    """Return all inventory items."""
    items = db.query(InventoryORM).order_by(InventoryORM.name).all()
    return items  # type: ignore[return-value]


@router.get("/inventory/alerts", response_model=List[InventoryAlert])
def get_inventory_alerts(db: Session = Depends(get_db)) -> List[InventoryAlert]:
    """Return inventory items that are low on stock OR near expiry (within 24 h)."""
    raw_anomalies = AnalyticsService.get_anomalies(db)
    alerts = [InventoryAlert(**a) for a in raw_anomalies]
    return alerts
