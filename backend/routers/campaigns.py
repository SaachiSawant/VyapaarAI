"""
routers/campaigns.py — Campaign endpoints for Vyapaar AI API.
"""

from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import Campaign as CampaignORM, get_db
from models import CampaignCreate, CampaignOut

router = APIRouter(tags=["Campaigns"])


@router.post("/campaigns/launch", response_model=CampaignOut, status_code=201)
def launch_campaign(payload: CampaignCreate, db: Session = Depends(get_db)) -> CampaignOut:
    """
    Create a new campaign record.
    Returns the created campaign with an estimated_redemptions field.
    """
    from datetime import datetime

    campaign = CampaignORM(
        created_at      = datetime.now(),
        title           = payload.title,
        discount_pct    = payload.discount_pct,
        target_segment  = payload.target_segment,
        start_time      = payload.start_time,
        end_time        = payload.end_time,
        estimated_reach = payload.estimated_reach,
        status          = "active",
    )
    try:
        db.add(campaign)
        db.commit()
        db.refresh(campaign)
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to create campaign: {exc}") from exc

    # Estimate redemptions: 30-65% based on discount depth
    disc = payload.discount_pct
    rate = 0.30 if disc <= 10 else (0.45 if disc <= 20 else (0.55 if disc <= 35 else 0.65))
    estimated_redemptions = int(payload.estimated_reach * rate)

    out = CampaignOut.model_validate(campaign)
    out.estimated_redemptions = estimated_redemptions
    return out


@router.get("/campaigns", response_model=List[CampaignOut])
def list_campaigns(db: Session = Depends(get_db)) -> List[CampaignOut]:
    """Return all campaigns, newest first."""
    campaigns = db.query(CampaignORM).order_by(CampaignORM.created_at.desc()).all()
    return campaigns  # type: ignore[return-value]
