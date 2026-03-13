"""
xAPI Educator Dashboard — Backend API
Stack: FastAPI + TRAX LRS + Groq + ChromaDB + scikit-learn
Deploy: Railway (free tier)
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import os

from lrs_client import LRSClient
from analytics import compute_kpis, get_students, activity_by_day, verb_distribution
from at_risk import detect_at_risk
from rag.agent import RAGAgent
from adapters.blackboard_adapter import router as bb_router
from adapters.google_classroom_adapter import router as gc_router

# ── App init ──────────────────────────────────────────────────
app = FastAPI(
    title="xAPI Dashboard API",
    description="Backend for the xAPI Educator Dashboard — RAG + ML + Analytics",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],   # Production: set your Vercel URL here
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Singletons ────────────────────────────────────────────────
lrs = LRSClient()
rag = RAGAgent()

# ── LMS Adapters (Blackboard + Google Classroom) ──────────────
app.include_router(bb_router)
app.include_router(gc_router)

# ── Pydantic models ───────────────────────────────────────────
class AskRequest(BaseModel):
    question: str
    course_id: Optional[str] = None

class ReportRequest(BaseModel):
    course_id: str
    report_type: str = "weekly"   # weekly | monthly | at_risk


# ══════════════════════════════════════════════════════════════
#  ANALYTICS ROUTES
# ══════════════════════════════════════════════════════════════

@app.get("/api/kpis")
async def get_kpis(course_id: str = None):
    """Global KPIs: active students, average score, completion rate, at-risk count"""
    statements = await lrs.get_statements(limit=2000, course=course_id)
    return compute_kpis(statements)


@app.get("/api/students")
async def get_all_students(course_id: str = None):
    """List of students with aggregated metrics from xAPI statements"""
    statements = await lrs.get_statements(limit=2000, course=course_id)
    students = get_students(statements)
    # Enrich with ML risk score
    risk_scores = detect_at_risk(statements)
    risk_map = {r["email"]: r for r in risk_scores}
    for s in students:
        s["risk"] = risk_map.get(s["email"], {}).get("risk_level", "low")
        s["risk_score"] = risk_map.get(s["email"], {}).get("risk_score", 0.0)
    return students


@app.get("/api/activity")
async def get_activity(days: int = 7, course_id: str = None):
    """Daily xAPI activity for charts"""
    statements = await lrs.get_statements(limit=5000, course=course_id)
    return activity_by_day(statements, days)


@app.get("/api/verbs")
async def get_verbs(course_id: str = None):
    """xAPI verb distribution (completed, attempted, failed…)"""
    statements = await lrs.get_statements(limit=2000, course=course_id)
    return verb_distribution(statements)


@app.get("/api/alerts")
async def get_alerts(course_id: str = None):
    """At-risk students detected by the ML model"""
    statements = await lrs.get_statements(limit=2000, course=course_id)
    return detect_at_risk(statements)


@app.get("/api/statements/recent")
async def get_recent_statements(limit: int = 20, course_id: str = None):
    """Latest raw xAPI statements from the LRS explorer"""
    return await lrs.get_statements(limit=limit, course=course_id)


# ══════════════════════════════════════════════════════════════
#  AI ROUTES
# ══════════════════════════════════════════════════════════════

@app.post("/api/ai/ask")
async def ask_ai(req: AskRequest):
    """
    RAG Agent: answer a natural language question about student data.
    e.g. 'Which students are at risk of failing this week?'
    """
    statements = await lrs.get_statements(limit=500, course=req.course_id)
    result = await rag.answer(req.question, statements)
    return result


@app.post("/api/ai/report")
async def generate_report(req: ReportRequest):
    """
    Generate an automatic pedagogical report via LLM (Groq / Llama 3.3 70B).
    Types: weekly | monthly | at_risk
    """
    statements = await lrs.get_statements(limit=2000, course=req.course_id)
    kpis = compute_kpis(statements)
    at_risk = detect_at_risk(statements)
    report = await rag.generate_report(req.report_type, kpis, at_risk, statements)
    return {"report": report, "generated_at": __import__("datetime").datetime.utcnow().isoformat()}


@app.get("/api/ai/recommendations/{student_email}")
async def get_recommendations(student_email: str, course_id: str = None):
    """
    Personalized content recommendations for a student.
    Based on their xAPI history + RAG over the course catalogue.
    """
    statements = await lrs.get_statements(limit=500, course=course_id)
    student_statements = [s for s in statements
                          if s.get("actor", {}).get("mbox") == f"mailto:{student_email}"]
    if not student_statements:
        raise HTTPException(404, f"No xAPI data found for {student_email}")
    recs = await rag.recommend(student_email, student_statements)
    return recs


# ══════════════════════════════════════════════════════════════
#  HEALTH + INFO
# ══════════════════════════════════════════════════════════════

@app.get("/health")
async def health():
    lrs_ok = await lrs.ping()
    return {
        "status": "ok",
        "lrs": "connected" if lrs_ok else "error",
        "ai_model": os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile"),
        "version": "1.0.0"
    }

@app.get("/")
def root():
    return {"message": "xAPI Dashboard API — visit /docs for the Swagger UI"}
