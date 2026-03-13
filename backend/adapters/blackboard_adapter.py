"""
Blackboard → xAPI Adapter
Receives Blackboard Learn events via REST Events API (Webhook)
and converts them to ADL-compliant xAPI statements.

Blackboard Docs: https://docs.anthology.com/rest-apis/learn/getting-started/rest-and-learn
"""

import os
import uuid
from datetime import datetime, timezone
from typing import Optional
import httpx
from fastapi import APIRouter, Request, HTTPException

router = APIRouter(prefix="/adapters/blackboard", tags=["Blackboard Adapter"])

# ── Blackboard event → xAPI ADL verb mapping ──────────────────
BB_EVENT_TO_VERB = {
    "bb.content.assignment.grade.created": ("completed", "https://adlnet.gov/expapi/verbs/completed"),
    "bb.content.assignment.grade.updated": ("scored",    "https://w3id.org/xapi/adl/verbs/scored"),
    "bb.content.file.read":                ("accessed",  "https://adlnet.gov/expapi/verbs/accessed"),
    "bb.course.content.created":           ("experienced","https://adlnet.gov/expapi/verbs/experienced"),
    "bb.course.membership.created":        ("registered","https://adlnet.gov/expapi/verbs/registered"),
    "bb.user.login":                       ("logged-in", "https://adlnet.gov/expapi/verbs/logged-in"),
    "bb.course.attempt.submitted":         ("attempted", "https://adlnet.gov/expapi/verbs/attempted"),
    "bb.course.attempt.graded":            ("passed",    "https://adlnet.gov/expapi/verbs/passed"),
}

LRS_URL  = os.getenv("LRS_URL",  "http://localhost:8080/xapi")
LRS_USER = os.getenv("LRS_USER", "admin")
LRS_PASS = os.getenv("LRS_PASS", "secret")


def bb_event_to_xapi(event: dict) -> Optional[dict]:
    """Convert a Blackboard REST event payload to an xAPI statement."""
    event_type = event.get("type", "")
    verb_info  = BB_EVENT_TO_VERB.get(event_type)
    if not verb_info:
        return None

    verb_name, verb_iri = verb_info

    user  = event.get("body", {}).get("user", {})
    email = user.get("email") or f"bb-user-{user.get('id', 'unknown')}@blackboard.local"
    actor = {
        "objectType": "Agent",
        "name": user.get("name", {}).get("full", email.split("@")[0]),
        "mbox": f"mailto:{email}"
    }

    verb = {"id": verb_iri, "display": {"en-US": verb_name}}

    content  = event.get("body", {}).get("content", {})
    course   = event.get("body", {}).get("course", {})
    obj_id   = content.get("id") or course.get("id") or "unknown"
    obj_name = content.get("title") or course.get("name") or "Blackboard Content"

    xapi_object = {
        "objectType": "Activity",
        "id": f"https://blackboard.uni.edu/content/{obj_id}",
        "definition": {
            "name": {"en-US": obj_name},
            "type": "http://adlnet.gov/expapi/activities/course"
        }
    }

    result = {}
    grade = event.get("body", {}).get("grade", {})
    if grade:
        score_raw = grade.get("score")
        score_max = grade.get("possible", 100)
        if score_raw is not None:
            result["score"] = {
                "raw":    float(score_raw),
                "max":    float(score_max),
                "scaled": round(float(score_raw) / float(score_max), 2)
            }
        result["completion"] = True
        result["success"]    = float(score_raw or 0) >= float(score_max or 100) * 0.5

    context = {
        "platform": "Blackboard Learn",
        "language": "en-US",
        "extensions": {
            "https://xapi.blackboard.com/extension/event-type": event_type,
            "https://xapi.blackboard.com/extension/course-id":  course.get("id", ""),
        }
    }

    statement = {
        "id":        str(uuid.uuid4()),
        "actor":     actor,
        "verb":      verb,
        "object":    xapi_object,
        "timestamp": event.get("timestamp", datetime.now(timezone.utc).isoformat()),
        "context":   context,
    }
    if result:
        statement["result"] = result

    return statement


async def forward_to_lrs(statement: dict) -> bool:
    import base64
    token = base64.b64encode(f"{LRS_USER}:{LRS_PASS}".encode()).decode()
    headers = {
        "Authorization": f"Basic {token}",
        "X-Experience-API-Version": "1.0.3",
        "Content-Type": "application/json",
    }
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.post(f"{LRS_URL}/statements", headers=headers, json=statement)
        return r.status_code in (200, 204)


@router.post("/webhook")
async def blackboard_webhook(request: Request):
    """
    Webhook endpoint for Blackboard Learn REST Events.
    Configure in Blackboard Admin → System Admin → REST API Integrations.
    Endpoint URL: https://your-backend.railway.app/adapters/blackboard/webhook
    """
    try:
        event = await request.json()
    except Exception:
        raise HTTPException(400, "Invalid JSON payload")

    statement = bb_event_to_xapi(event)
    if not statement:
        return {"status": "skipped", "reason": f"Unmapped event type: {event.get('type')}"}

    sent = await forward_to_lrs(statement)
    return {
        "status":       "forwarded" if sent else "lrs_error",
        "statement_id": statement["id"],
        "verb":         statement["verb"]["display"]["en-US"],
        "actor":        statement["actor"]["mbox"],
    }


@router.get("/events")
def list_supported_events():
    """List all supported Blackboard events and their xAPI verb mapping."""
    return [
        {"blackboard_event": k, "xapi_verb": v[0], "iri": v[1]}
        for k, v in BB_EVENT_TO_VERB.items()
    ]
