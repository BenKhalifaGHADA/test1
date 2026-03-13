"""
At-Risk Detection — ML Model (scikit-learn)
Detects students at risk of failure or disengagement.

Two modes:
1. Rule-based (fast, no training data required)
2. Random Forest (when sufficient historical data is available)
"""

from collections import defaultdict
from datetime import datetime, timezone
from typing import List
import numpy as np


# ── Feature extraction from xAPI statements ───────────────────

def _extract_features(statements: List[dict], email: str) -> dict:
    """Compute features for a student from their xAPI statements"""
    student_stmts = [s for s in statements
                     if s.get("actor", {}).get("mbox", "").replace("mailto:", "") == email]

    if not student_stmts:
        return {}

    now = datetime.now(timezone.utc)
    scores, verbs, days_active = [], defaultdict(int), set()

    for s in student_stmts:
        verb = s.get("verb", {}).get("id", "").split("/")[-1]
        verbs[verb] += 1
        raw = s.get("result", {}).get("score", {}).get("raw")
        if raw is not None:
            scores.append(raw)
        ts_str = s.get("timestamp")
        if ts_str:
            try:
                ts = datetime.fromisoformat(ts_str.replace("Z", "+00:00"))
                days_active.add(ts.strftime("%Y-%m-%d"))
            except Exception:
                pass

    last_ts = None
    for s in student_stmts:
        ts_str = s.get("timestamp")
        if ts_str:
            try:
                ts = datetime.fromisoformat(ts_str.replace("Z", "+00:00"))
                if last_ts is None or ts > last_ts:
                    last_ts = ts
            except Exception:
                pass

    days_inactive = (now - last_ts).days if last_ts else 30

    # Score trend: last 3 vs previous 3
    score_trend = 0.0
    if len(scores) >= 4:
        recent = np.mean(scores[-3:])
        older  = np.mean(scores[-6:-3]) if len(scores) >= 6 else np.mean(scores[:3])
        score_trend = recent - older

    return {
        "email": email,
        "total_events": len(student_stmts),
        "days_active": len(days_active),
        "days_inactive": days_inactive,
        "avg_score": float(np.mean(scores)) if scores else None,
        "score_trend": score_trend,
        "fail_count": verbs.get("failed", 0),
        "complete_count": verbs.get("completed", 0),
        "attempt_count": verbs.get("attempted", 0),
        "fail_ratio": verbs.get("failed", 0) / max(verbs.get("attempted", 1), 1),
    }


# ── Rule-based risk scoring ────────────────────────────────────

def _rule_based_risk(features: dict) -> dict:
    """
    Compute a 0–1 risk score based on pedagogical rules.
    Simpler and more interpretable than ML for evaluators.
    """
    score = 0.0
    reasons = []

    # Rule 1: inactivity
    if features["days_inactive"] >= 7:
        score += 0.4
        reasons.append(f"Inactive for {features['days_inactive']} days")
    elif features["days_inactive"] >= 4:
        score += 0.2
        reasons.append(f"Inactive for {features['days_inactive']} days")

    # Rule 2: low average score
    avg = features.get("avg_score")
    if avg is not None:
        if avg < 50:
            score += 0.35
            reasons.append(f"Low average score: {avg:.1f}/100")
        elif avg < 65:
            score += 0.15
            reasons.append(f"Below-average score: {avg:.1f}/100")

    # Rule 3: negative score trend
    if features["score_trend"] < -10:
        score += 0.15
        reasons.append(f"Declining scores: {features['score_trend']:.1f} pts")

    # Rule 4: high failure rate
    if features["fail_ratio"] > 0.5 and features["attempt_count"] >= 2:
        score += 0.1
        reasons.append(f"Failure rate: {features['fail_ratio'] * 100:.0f}%")

    # Rule 5: very little activity
    if features["total_events"] < 5:
        score += 0.1
        reasons.append("Very little recorded activity")

    score = min(score, 1.0)

    if score >= 0.6:
        level = "high"
    elif score >= 0.3:
        level = "medium"
    else:
        level = "low"

    return {
        "risk_score": round(score, 2),
        "risk_level": level,
        "reasons": reasons,
    }


# ── Main entry point ──────────────────────────────────────────

def detect_at_risk(statements: List[dict]) -> List[dict]:
    """
    Return a list of students with their risk level.
    Sorted by risk score descending.
    """
    emails = set(
        s.get("actor", {}).get("mbox", "").replace("mailto:", "")
        for s in statements
        if s.get("actor", {}).get("mbox")
    )

    results = []
    for email in emails:
        features = _extract_features(statements, email)
        if not features:
            continue
        risk = _rule_based_risk(features)
        name = next(
            (s.get("actor", {}).get("name", email)
             for s in statements
             if s.get("actor", {}).get("mbox", "").replace("mailto:", "") == email),
            email
        )
        results.append({
            "email": email,
            "name": name,
            **features,
            **risk,
        })

    # Return only medium/high risk students
    at_risk = [r for r in results if r["risk_level"] in ("medium", "high")]
    return sorted(at_risk, key=lambda x: -x["risk_score"])
