"""
agent/graph.py — LangGraph stateful agent for Vyapaar AI.

Graph topology:
  sense_node → reason_node → act_node → [INTERRUPT] → verify_node → END

The agent always pauses at verify_node so the merchant must explicitly
approve before any action is executed.
"""

from __future__ import annotations

import json
import os
import uuid
from datetime import datetime
from typing import Any, TypedDict

from agent.prompts import MOCK_RESPONSE, SYSTEM_PROMPT
from analytics.anomaly import AnalyticsService
from guardrails.pii_masker import mask_pii


# ---------------------------------------------------------------------------
# State definition
# ---------------------------------------------------------------------------

class AgentState(TypedDict):
    messages: list
    sales_context: dict
    anomalies: list
    proposed_actions: list
    pending_approval: bool
    confirmed_actions: list
    audit_entries: list
    insight: str
    run_id: str


# ---------------------------------------------------------------------------
# Node implementations
# ---------------------------------------------------------------------------

def sense_node(state: AgentState, db) -> AgentState:
    """Pull live data from the database and populate sales_context + anomalies."""
    summary   = AnalyticsService.get_daily_summary(db)
    anomalies = AnalyticsService.get_anomalies(db)
    cash_flow = AnalyticsService.get_cash_flow_monthly(db)
    score     = AnalyticsService.get_credit_score(db)

    sales_context = {
        "daily_summary": summary,
        "cash_flow_monthly": cash_flow,
        "credit_score": score,
    }
    return {
        **state,
        "sales_context": sales_context,
        "anomalies": anomalies,
    }


def reason_node(state: AgentState) -> AgentState:
    """Call Gemini LLM with masked context to get insight + proposed actions."""
    api_key = os.getenv("GEMINI_API_KEY", "")

    # Build a masked context string for the LLM
    masked_summary   = mask_pii(json.dumps(state["sales_context"],  default=str))
    masked_anomalies = mask_pii(json.dumps(state["anomalies"],      default=str))

    user_content = (
        f"Sales context (PII masked):\n{masked_summary}\n\n"
        f"Inventory anomalies:\n{masked_anomalies}\n\n"
        "Based on this data, provide your insight and proposed actions."
    )

    if not api_key or api_key == "your_gemini_api_key_here":
        # Demo mode: return hardcoded mock response
        llm_response = MOCK_RESPONSE
    else:
        gemini_model = os.getenv("GEMINI_MODEL", "gemini-flash-latest")
        try:
            try:
                from langchain_core.messages import HumanMessage, SystemMessage
                from langchain_google_genai import ChatGoogleGenerativeAI
                llm = ChatGoogleGenerativeAI(
                    model=gemini_model,
                    google_api_key=api_key,
                    temperature=0.4,
                )
                messages = [
                    SystemMessage(content=SYSTEM_PROMPT),
                    HumanMessage(content=user_content),
                ]
                response = llm.invoke(messages)
                content = response.content
                if isinstance(content, list):
                    raw = "".join(
                        part.get("text", "") if isinstance(part, dict) else str(part)
                        for part in content
                    ).strip()
                else:
                    raw = str(content).strip()
            except (ImportError, OSError):
                import httpx
                resp = httpx.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/{gemini_model}:generateContent?key={api_key}",
                    json={
                        "system_instruction": {"parts": [{"text": SYSTEM_PROMPT}]},
                        "contents": [{"parts": [{"text": user_content}]}],
                        "generationConfig": {"temperature": 0.4},
                    },
                    timeout=15.0,
                )
                resp.raise_for_status()
                raw = resp.json()["candidates"][0]["content"]["parts"][0]["text"].strip()

            # Strip markdown fences if model added them
            if raw.startswith("```"):
                raw = raw.split("```")[1]
                if raw.startswith("json"):
                    raw = raw[4:]
            llm_response = json.loads(raw)
        except Exception as exc:
            # Fall back to mock response on any error
            llm_response = {
                **MOCK_RESPONSE,
                "insight": MOCK_RESPONSE["insight"] + f" [LLM error: {str(exc)[:60]}]",
            }

    return {
        **state,
        "insight": llm_response.get("insight", ""),
        "proposed_actions": llm_response.get("actions", []),
        "messages": state.get("messages", []) + [{"role": "assistant", "content": json.dumps(llm_response)}],
    }


def act_node(state: AgentState) -> AgentState:
    """
    Gate node — sets pending_approval=True and returns without executing anything.
    The LangGraph interrupt happens before verify_node.
    """
    return {
        **state,
        "pending_approval": True,
    }


def verify_node(state: AgentState, db, audit_id: int | None = None) -> AgentState:
    """
    Execute confirmed actions and log to audit_logs.
    Only called after explicit merchant approval (interrupt cleared).
    """
    from agent.tools import draft_reorder_tool, generate_credit_file_tool, launch_offer_tool
    from database import AuditLog
    from guardrails.pii_masker import mask_id_for_display

    executed  = []
    audit_entries = list(state.get("audit_entries", []))

    for action in state.get("confirmed_actions", []):
        action_type = action.get("action_type")
        details     = action.get("details", {})
        result: dict[str, Any] = {}

        try:
            if action_type == "launch_offer":
                result = launch_offer_tool(
                    discount_pct    = details.get("discount_pct", 10),
                    target_segment  = details.get("target_segment", "all_customers"),
                    start_hour      = details.get("start_hour", 10),
                    end_hour        = details.get("end_hour", 20),
                    estimated_reach = details.get("estimated_reach", 100),
                    title           = details.get("title", ""),
                )
                masked_id = mask_id_for_display(f"CAMP{result.get('campaign_id', 0):04d}")

            elif action_type == "draft_reorder":
                result = draft_reorder_tool(
                    sku            = details.get("sku", ""),
                    supplier_name  = details.get("supplier_name", ""),
                    supplier_phone = details.get("supplier_phone", "[PHONE_NUMBER]"),
                    quantity       = details.get("quantity", 1),
                    delivery_day   = details.get("delivery_day", "tomorrow"),
                    item_name      = details.get("item_name", ""),
                )
                masked_id = mask_id_for_display(f"ROR{details.get('sku', 'XXX')[:6]}")

            elif action_type == "generate_credit_file":
                result = generate_credit_file_tool(
                    db          = db,
                    period_days = details.get("period_days", 90),
                )
                masked_id = mask_id_for_display(f"DOC{result.get('doc_id', 0):04d}")

            else:
                result = {"error": f"Unknown action_type: {action_type}"}
                masked_id = "UNK-***-0000"

            status = "done" if "error" not in result else "failed"

        except Exception as exc:
            result    = {"error": str(exc)}
            masked_id = "ERR-***-0000"
            status    = "failed"

        # Update existing pending audit log if audit_id is provided, otherwise create new
        log = db.query(AuditLog).filter(AuditLog.id == audit_id).first() if audit_id else None
        if log is not None:
            log.timestamp        = datetime.now()
            log.status           = status
            log.executed_by      = "merchant"
            log.confirmed_action = json.dumps(result, default=str)
            log.details          = json.dumps(result, default=str)[:500]
            db.commit()
            db.refresh(log)
        else:
            log = AuditLog(
                timestamp         = datetime.now(),
                action_type       = action_type,
                masked_id         = masked_id,
                details           = json.dumps(result, default=str)[:500],
                status            = status,
                executed_by       = "merchant",
                proposed_action   = json.dumps(action, default=str),
                confirmed_action  = json.dumps(result, default=str),
            )
            db.add(log)
            db.commit()
            db.refresh(log)

        executed.append({"action": action, "result": result, "audit_id": log.id, "status": status})
        audit_entries.append(log.id)

    return {
        **state,
        "confirmed_actions": executed,
        "pending_approval": False,
        "audit_entries": audit_entries,
    }


# ---------------------------------------------------------------------------
# Graph builder
# ---------------------------------------------------------------------------

def build_graph(db=None):
    """Build and return a compiled LangGraph StateGraph with human-in-the-loop interrupt."""
    try:
        from langgraph.checkpoint.memory import MemorySaver
        from langgraph.graph import END, StateGraph
    except (ImportError, OSError):
        return None  # LangGraph unavailable or blocked — handled in runner fallback

    graph = StateGraph(AgentState)

    graph.add_node("sense_node",  lambda s: sense_node(s, db))
    graph.add_node("reason_node", reason_node)
    graph.add_node("act_node",    act_node)
    graph.add_node("verify_node", lambda s: verify_node(s, db))

    graph.set_entry_point("sense_node")
    graph.add_edge("sense_node",  "reason_node")
    graph.add_edge("reason_node", "act_node")
    graph.add_edge("act_node",    "verify_node")
    graph.add_edge("verify_node", END)

    checkpointer = MemorySaver()
    return graph.compile(checkpointer=checkpointer, interrupt_before=["verify_node"])


# ---------------------------------------------------------------------------
# High-level runner functions (used by routers)
# ---------------------------------------------------------------------------

def run_analysis_pipeline(db) -> dict[str, Any]:
    """
    Run sense → reason → act using compiled LangGraph (interrupts before verify_node).
    Returns insight + proposed_actions (never executes anything).
    """
    run_id = str(uuid.uuid4())[:8]
    initial_state: AgentState = {
        "messages": [],
        "sales_context": {},
        "anomalies": [],
        "proposed_actions": [],
        "pending_approval": False,
        "confirmed_actions": [],
        "audit_entries": [],
        "insight": "",
        "run_id": run_id,
    }

    compiled = build_graph(db)
    if compiled is not None:
        config = {"configurable": {"thread_id": run_id}}
        state = compiled.invoke(initial_state, config=config)
    else:
        state = sense_node(initial_state, db)
        state = reason_node(state)
        state = act_node(state)

    return {
        "insight": state.get("insight", ""),
        "proposed_actions": state.get("proposed_actions", []),
        "pending_approval": state.get("pending_approval", True),
        "run_id": run_id,
    }


def run_verify_pipeline(
    db,
    action_type: str,
    action_data: dict[str, Any],
    audit_id: int | None = None,
) -> dict[str, Any]:
    """
    Run the verify node for a single confirmed action.
    Returns execution result + audit_id.
    """
    state: AgentState = {
        "messages": [],
        "sales_context": {},
        "anomalies": [],
        "proposed_actions": [],
        "pending_approval": False,
        "confirmed_actions": [{"action_type": action_type, "details": action_data}],
        "audit_entries": [],
        "insight": "",
        "run_id": "verify",
    }

    result_state = verify_node(state, db, audit_id=audit_id)
    confirmed = result_state.get("confirmed_actions", [])

    if confirmed:
        item = confirmed[0]
        return {
            "success": item.get("status") == "done",
            "action_type": action_type,
            "result": item.get("result", {}),
            "audit_id": item.get("audit_id"),
            "message": "Action executed and logged." if item.get("status") == "done" else "Action failed.",
        }
    return {"success": False, "action_type": action_type, "result": {}, "message": "No result returned."}
