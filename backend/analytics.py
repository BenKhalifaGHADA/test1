"""
Analytics — Compute pedagogical metrics from xAPI statements
"""

from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import List, Dict


# ── Helpers ───────────────────────────────────────────────────

def _verb(s: dict) -> str:
    return s.get("verb", {}).get("id", "").split("/")[-1]

def _actor(s: dict) -> str:
    return s.get("actor", {}).get("mbox", "").replace("mailto:", "")

def _score(s: dict):
    return s.get("result", {}).get("score", {}).get("raw")

def _platform(s: dict) -> str:
    return s.get("context", {}).get("platform", "Unknown")

def _ts(s: dict):
    ts = s.get("timestamp")
    if not ts:
        return None
    try:
        return datetime.fromisoformat(ts.replace("Z", "+00:00"))
    except Exception:
        return None

def _days_ago(s: dict) -> int:
    ts = _ts(s)
    if not ts:
        return 999
    return (datetime.now(timezone.utc) - ts).days


# ── Global KPIs ───────────────────────────────────────────────

def compute_kpis(statements: List[dict]) -> dict:
    if not statements:
        return {"activeStudents": 0, "completionRate": 0,
                "avgScore": 0, "atRiskCount": 0, "totalStatements": 0}

    actors = set(_actor(s) for s in statements)
    total_students = len(actors)

    # Active in the last 7 days
    active = set(_actor(s) for s in statements if _days_ago(s) <= 7)

    # Completion rate
    completed_actors = set(_actor(s) for s in statements if _verb(s) == "completed")
    completion_rate = round(len(completed_actors) / total_students * 100, 1) if total_students else 0

    # Average score
    scores = [_score(s) for s in statements if _score(s) is not None]
    avg_score = round(sum(scores) / len(scores), 1) if scores else 0

    # At-risk: inactive for 5+ days
    last_seen = {}
    for s in statements:
        email = _actor(s)
        d = _days_ago(s)
        if email not in last_seen or d < last_seen[email]:
            last_seen[email] = d
    at_risk_count = sum(1 for d in last_seen.values() if d >= 5)

    return {
        "activeStudents": len(active),
        "totalStudents": total_students,
        "completionRate": completion_rate,
        "avgScore": avg_score,
        "atRiskCount": at_risk_count,
        "totalStatements": len(statements),
    }


# ── Student list ──────────────────────────────────────────────

def get_students(statements: List[dict]) -> List[dict]:
    by_student: Dict[str, dict] = defaultdict(lambda: {
        "email": "",
        "name": "",
        "statements": [],
        "scores": [],
        "platforms": set(),
        "verbs": defaultdict(int),
        "lastActivity": None,
    })

    for s in statements:
        email = _actor(s)
        st = by_student[email]
        st["email"] = email
        st["name"] = s.get("actor", {}).get("name", email.split("@")[0])
        st["statements"].append(s)
        if _score(s) is not None:
            st["scores"].append(_score(s))
        st["platforms"].add(_platform(s))
        st["verbs"][_verb(s)] += 1
        ts = _ts(s)
        if ts and (st["lastActivity"] is None or ts > st["lastActivity"]):
            st["lastActivity"] = ts

    result = []
    for email, st in by_student.items():
        scores = st["scores"]
        last = st["lastActivity"]
        days_inactive = (datetime.now(timezone.utc) - last).days if last else 999

        result.append({
            "email": email,
            "name": st["name"],
            "totalEvents": len(st["statements"]),
            "avgScore": round(sum(scores) / len(scores), 1) if scores else None,
            "completion": round(st["verbs"].get("completed", 0) / max(len(st["statements"]), 1) * 100),
            "platform": ", ".join(st["platforms"]),
            "lastActivity": last.isoformat() if last else None,
            "daysInactive": days_inactive,
            "topVerb": max(st["verbs"], key=st["verbs"].get) if st["verbs"] else "—",
        })

    return sorted(result, key=lambda x: x["daysInactive"])


# ── Activity by day ───────────────────────────────────────────

def activity_by_day(statements: List[dict], days: int = 7) -> List[dict]:
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    counts: Dict[str, int] = defaultdict(int)

    for s in statements:
        ts = _ts(s)
        if ts and ts >= cutoff:
            day_key = ts.strftime("%Y-%m-%d")
            counts[day_key] += 1

    # Fill days with no activity
    result = []
    for i in range(days):
        d = (datetime.now(timezone.utc) - timedelta(days=days - 1 - i)).strftime("%Y-%m-%d")
        result.append({"date": d, "count": counts.get(d, 0)})

    return result


# ── Verb distribution ─────────────────────────────────────────

def verb_distribution(statements: List[dict]) -> List[dict]:
    counts: Dict[str, int] = defaultdict(int)
    for s in statements:
        counts[_verb(s)] += 1

    total = sum(counts.values()) or 1
    return [
        {"verb": v, "count": c, "pct": round(c / total * 100, 1)}
        for v, c in sorted(counts.items(), key=lambda x: -x[1])
    ]


# ── Engagement heatmap (hour × weekday) ──────────────────────

def engagement_heatmap(statements: List[dict]) -> dict:
    """Returns a 7-day × 24-hour activity grid"""
    days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    grid = {d: [0] * 24 for d in days}

    for s in statements:
        ts = _ts(s)
        if ts:
            day = days[ts.weekday()]
            grid[day][ts.hour] += 1

    return grid
