"""
routers/agent.py — Agent (LangGraph) endpoints for Vyapaar AI API.
"""

from __future__ import annotations

from datetime import datetime
from typing import List

from fastapi import APIRouter, Body, Depends, HTTPException
from sqlalchemy.orm import Session

from agent.graph import run_analysis_pipeline, run_verify_pipeline
from database import AuditLog, get_db
from models import (
    ActionApproval,
    ActionDismiss,
    ActionResult,
    AgentRequest,
    AgentResponse,
    AuditLogOut,
    ProposedAction,
)

router = APIRouter(tags=["Agent"])


@router.post("/agent/analyze", response_model=AgentResponse)
def analyze(
    payload: AgentRequest = Body(default_factory=AgentRequest),
    db: Session = Depends(get_db),
) -> AgentResponse:
    """
    Run the full LangGraph sense → reason → act pipeline.
    Returns the agent insight and proposed actions — nothing is executed yet.
    """
    try:
        result = run_analysis_pipeline(db)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Agent pipeline error: {exc}") from exc

    proposed = [
        ProposedAction(
            action_type = a.get("action_type", "unknown"),
            reasoning   = a.get("reasoning", ""),
            details     = a.get("details", {}),
            risk_level  = a.get("risk_level", "low"),
        )
        for a in result.get("proposed_actions", [])
    ]

    return AgentResponse(
        insight          = result.get("insight", ""),
        proposed_actions = proposed,
        pending_approval = result.get("pending_approval", True),
        run_id           = result.get("run_id"),
    )


@router.post("/agent/confirm", response_model=ActionResult)
def confirm_action(payload: ActionApproval, db: Session = Depends(get_db)) -> ActionResult:
    """
    Execute a single merchant-approved action via the verify node.
    Logs result to audit_logs.
    """
    if not payload.merchant_confirmed:
        raise HTTPException(status_code=400, detail="merchant_confirmed must be true to execute action")

    try:
        result = run_verify_pipeline(
            db,
            payload.action_type,
            payload.action_data,
            audit_id=payload.audit_id,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Action execution error: {exc}") from exc

    return ActionResult(
        success     = result.get("success", False),
        action_type = payload.action_type,
        result      = result.get("result", {}),
        audit_id    = result.get("audit_id"),
        message     = result.get("message", ""),
    )


@router.post("/agent/dismiss")
def dismiss_action(payload: ActionDismiss, db: Session = Depends(get_db)) -> dict:
    """Mark a pending action in audit_logs as dismissed by the merchant."""
    if payload.audit_id:
        log = db.query(AuditLog).filter(AuditLog.id == payload.audit_id).first()
        if log:
            log.status = "dismissed"
            log.timestamp = datetime.now()
            log.executed_by = "merchant"
            db.commit()
            return {"success": True, "audit_id": log.id, "status": "dismissed"}
    return {"success": True, "status": "dismissed"}


@router.get("/agent/actions", response_model=List[AuditLogOut])
def get_actions(db: Session = Depends(get_db)) -> List[AuditLogOut]:
    """Return all pending and completed actions from audit_logs, newest first."""
    logs = (
        db.query(AuditLog)
        .filter(AuditLog.action_type.in_(["launch_offer", "draft_reorder", "generate_credit_file"]))
        .order_by(AuditLog.timestamp.desc())
        .all()
    )
    return logs  # type: ignore[return-value]
