"""
Google Classroom → xAPI Adapter
Consumes Google Classroom events via Google Cloud Pub/Sub
and converts them to ADL-compliant xAPI statements.

Prerequisites (all free):
  1. Google Cloud Project (free tier)
  2. Enable Google Classroom API
  3. Enable Google Cloud Pub/Sub
  4. Create a Service Account with Classroom readonly scope
  5. Configure a push subscription pointing to this endpoint

Docs: https://developers.google.com/classroom/guides/push-notifications
"""

import os
import uuid
import base64
import json
from datetime import datetime, timezone
from typing import Optional
import httpx
from fastapi import APIRouter, Request, HTTPException

router = APIRouter(prefix="/adapters/gclassroom", tags=["Google Classroom Adapter"])

# ── Google Classroom event → xAPI ADL verb mapping ────────────
GC_EVENT_TO_VERB = {
    "google.classroom.coursework.studentsubmission.turned-in": (
        "submitted", "http://activitystrea.ms/schema/1.0/submit"
    ),
    "google.classroom.coursework.studentsubmission.returned": (
        "received",  "https://adlnet.gov/expapi/verbs/received"
    ),
    "google.classroom.coursework.created": (
        "experienced", "https://adlnet.gov/expapi/verbs/experienced"
    ),
    "google.classroom.course.created": (
        "registered", "https://adlnet.gov/expapi/verbs/registered"
    ),
    "google.classroom.student.enrolled": (
        "registered", "https://adlnet.gov/expapi/verbs/registered"
    ),
    "google.classroom.student.unenrolled": (
        "unregistered", "https://adlnet.gov/expapi/verbs/unregistered"
    ),
    "google.classroom.announcement.created": (
        "accessed", "https://adlnet.gov/expapi/verbs/accessed"
    ),
    "google.classroom.courseWorkmaterial.created": (
        "accessed", "https://adlnet.gov/expapi/verbs/accessed"
    ),
}

LRS_URL  = os.getenv("LRS_URL",  "http://localhost:8080/xapi")
LRS_USER = os.getenv("LRS_USER", "admin")
LRS_PASS = os.getenv("LRS_PASS", "secret")
GC_PROJECT_ID = os.getenv("GOOGLE_CLOUD_PROJECT_ID", "")


def gc_event_to_xapi(event_type: str, resource_id: str, data: dict) -> Optional[dict]:
    """Convert a Google Classroom Pub/Sub message to an xAPI statement."""
    verb_info = GC_EVENT_TO_VERB.get(event_type)
    if not verb_info:
        return None

    verb_name, verb_iri = verb_info

    actor_email = data.get("studentEmail") or data.get("userId") or "unknown@classroom.google.com"
    actor_name  = data.get("studentName") or actor_email.split("@")[0]
    actor = {
        "objectType": "Agent",
        "name":  actor_name,
        "mbox":  f"mailto:{actor_email}"
    }

    verb = {"id": verb_iri, "display": {"en-US": verb_name}}

    course_id = data.get("courseId", "")
    obj_title = data.get("title") or data.get("courseTitle") or "Google Classroom Activity"

    xapi_object = {
        "objectType": "Activity",
        "id": f"https://classroom.google.com/c/{course_id}/items/{resource_id}",
        "definition": {
            "name": {"en-US": obj_title},
            "type": _infer_activity_type(event_type),
            "extensions": {
                "https://xapi.gclassroom.com/extension/course-id":   course_id,
                "https://xapi.gclassroom.com/extension/resource-id": resource_id,
            }
        }
    }

    result = {}
    if "grade" in data or "assignedGrade" in data:
        raw    = float(data.get("assignedGrade") or data.get("grade") or 0)
        max_pts = float(data.get("maxPoints") or 100)
        result = {
            "score": {"raw": raw, "max": max_pts, "scaled": round(raw / max_pts, 2)},
            "completion": True,
            "success": raw >= max_pts * 0.5,
        }

    context = {
        "platform": "Google Classroom",
        "language": "en-US",
        "contextActivities": {
            "grouping": [{
                "objectType": "Activity",
                "id": f"https://classroom.google.com/c/{course_id}",
                "definition": {"name": {"en-US": data.get("courseTitle", "Course")}}
            }]
        },
        "extensions": {
            "https://xapi.gclassroom.com/extension/event-type": event_type,
            "https://xapi.gclassroom.com/extension/project-id": GC_PROJECT_ID,
        }
    }

    statement = {
        "id":        str(uuid.uuid4()),
        "actor":     actor,
        "verb":      verb,
        "object":    xapi_object,
        "timestamp": data.get("updateTime", datetime.now(timezone.utc).isoformat()),
        "context":   context,
    }
    if result:
        statement["result"] = result

    return statement


def _infer_activity_type(event_type: str) -> str:
    if "coursework" in event_type or "submission" in event_type:
        return "http://adlnet.gov/expapi/activities/assessment"
    if "course" in event_type or "student" in event_type:
        return "http://adlnet.gov/expapi/activities/course"
    return "http://adlnet.gov/expapi/activities/module"


async def forward_to_lrs(statement: dict) -> bool:
    token = base64.b64encode(f"{LRS_USER}:{LRS_PASS}".encode()).decode()
    headers = {
        "Authorization":            f"Basic {token}",
        "X-Experience-API-Version": "1.0.3",
        "Content-Type":             "application/json",
    }
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.post(f"{LRS_URL}/statements", headers=headers, json=statement)
        return r.status_code in (200, 204)


@router.post("/pubsub")
async def google_classroom_pubsub(request: Request):
    """
    Push endpoint for Google Cloud Pub/Sub.
    Configure in GCP Console → Pub/Sub → Subscriptions → Push endpoint:
    https://your-backend.railway.app/adapters/gclassroom/pubsub

    Expected Pub/Sub envelope:
    { "message": { "data": "<base64 JSON>", "attributes": {...} }, "subscription": "..." }
    """
    try:
        body = await request.json()
    except Exception:
        raise HTTPException(400, "Invalid JSON")

    message  = body.get("message", {})
    raw_data = message.get("data", "")

    try:
        decoded = base64.b64decode(raw_data).decode("utf-8")
        data    = json.loads(decoded)
    except Exception as e:
        raise HTTPException(400, f"Cannot decode Pub/Sub message: {e}")

    attrs       = message.get("attributes", {})
    event_type  = attrs.get("eventType", data.get("eventType", ""))
    resource_id = attrs.get("resourceId", data.get("id", str(uuid.uuid4())))

    statement = gc_event_to_xapi(event_type, resource_id, data)

    if not statement:
        # Return 200 so Pub/Sub doesn't retry indefinitely
        return {"status": "skipped", "reason": f"Unmapped event: {event_type}"}

    sent = await forward_to_lrs(statement)
    return {
        "status":       "forwarded" if sent else "lrs_error",
        "statement_id": statement["id"],
        "verb":         statement["verb"]["display"]["en-US"],
        "actor":        statement["actor"]["mbox"],
    }


@router.get("/events")
def list_supported_events():
    """List all supported Google Classroom events."""
    return [
        {"classroom_event": k, "xapi_verb": v[0], "iri": v[1]}
        for k, v in GC_EVENT_TO_VERB.items()
    ]
