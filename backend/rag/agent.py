"""
RAG Agent — Q&A + Auto Reports + Personalized Recommendations
Stack: Groq (free LLM) + ChromaDB (vector store)
"""

import os
import json
import re
from typing import List
import chromadb
from groq import AsyncGroq

GROQ_MODEL  = os.getenv("GROQ_MODEL",  "llama-3.3-70b-versatile")
CHROMA_HOST = os.getenv("CHROMA_HOST", "localhost")
CHROMA_PORT = int(os.getenv("CHROMA_PORT", "8200"))


class RAGAgent:
    def __init__(self):
        # Groq client (free LLM, ultra-fast inference)
        self.groq = AsyncGroq(api_key=os.getenv("GROQ_API_KEY"))

        # ChromaDB — vector store for RAG
        try:
            self.chroma = chromadb.HttpClient(host=CHROMA_HOST, port=CHROMA_PORT)
            self.collection = self.chroma.get_or_create_collection(
                name="xapi_statements",
                metadata={"hnsw:space": "cosine"}
            )
        except Exception as e:
            print(f"ChromaDB not available: {e}. RAG will use direct context only.")
            self.chroma     = None
            self.collection = None

    # ── Index statements into ChromaDB ────────────────────────

    def _statement_to_text(self, s: dict) -> str:
        """Convert an xAPI statement to human-readable text for embedding"""
        actor    = s.get("actor", {}).get("name") or s.get("actor", {}).get("mbox", "?")
        verb     = (s.get("verb", {}).get("display", {}).get("en-US")
                    or s.get("verb", {}).get("id", "?").split("/")[-1])
        obj      = (s.get("object", {}).get("definition", {}).get("name", {}).get("en-US")
                    or s.get("object", {}).get("id", "?"))
        platform = s.get("context", {}).get("platform", "?")
        date     = (s.get("timestamp") or "?")[:10]
        score    = s.get("result", {}).get("score", {}).get("raw")
        score_txt = f" with a score of {score}/100" if score else ""
        return f"{actor} {verb} '{obj}' on {platform} on {date}{score_txt}."

    def _index_statements(self, statements: List[dict]):
        if not self.collection:
            return
        docs, ids, metas = [], [], []
        for s in statements:
            sid = s.get("id", "")
            if not sid:
                continue
            docs.append(self._statement_to_text(s))
            ids.append(sid)
            metas.append({
                "actor":    s.get("actor", {}).get("mbox", ""),
                "verb":     s.get("verb", {}).get("id", "").split("/")[-1],
                "platform": s.get("context", {}).get("platform", ""),
                "date":     (s.get("timestamp") or "")[:10],
            })
        if docs:
            self.collection.upsert(documents=docs, ids=ids, metadatas=metas)

    def _retrieve(self, question: str, n: int = 10) -> list:
        if not self.collection:
            return []
        try:
            results = self.collection.query(query_texts=[question], n_results=n)
            return results["documents"][0] if results["documents"] else []
        except Exception:
            return []

    # ── Natural language Q&A ──────────────────────────────────

    async def answer(self, question: str, statements: List[dict]) -> dict:
        self._index_statements(statements)

        retrieved = self._retrieve(question, n=12)
        context   = ("\n".join(retrieved) if retrieved
                     else "\n".join(self._statement_to_text(s) for s in statements[:30]))

        prompt = f"""You are a pedagogical assistant expert in xAPI learning analytics.
You help teachers understand their students' activities and performance.

STUDENT ACTIVITY DATA:
{context}

TEACHER QUESTION: {question}

Answer concisely, accurately, and with actionable insights.
- If you identify at-risk students, name them and explain why.
- If you recommend actions, be specific.
- Do not invent data that is not present in the context above.
"""
        response = await self.groq.chat.completions.create(
            model=GROQ_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.3,
            max_tokens=800,
        )
        answer_text = response.choices[0].message.content

        return {
            "answer":          answer_text,
            "sources_used":    len(retrieved),
            "model":           GROQ_MODEL,
            "context_preview": retrieved[:3] if retrieved else [],
        }

    # ── Auto report generation ────────────────────────────────

    async def generate_report(
        self, report_type: str, kpis: dict,
        at_risk: list, statements: List[dict]
    ) -> str:
        summaries   = "\n".join(self._statement_to_text(s) for s in statements[:50])
        at_risk_txt = json.dumps(
            [{"name": r["name"], "risk": r["risk_level"], "reasons": r["reasons"]}
             for r in at_risk[:5]],
            indent=2
        )

        report_prompts = {
            "weekly":  "a weekly report on activity and performance",
            "monthly": "a monthly pedagogical summary report",
            "at_risk": "an alert report on students requiring immediate intervention",
        }
        rtype = report_prompts.get(report_type, "a pedagogical report")

        prompt = f"""You are an expert in instructional design. Generate {rtype} in Markdown.

COURSE KPIs:
- Active students : {kpis.get('activeStudents')} / {kpis.get('totalStudents')}
- Completion rate : {kpis.get('completionRate')}%
- Average score   : {kpis.get('avgScore')}/100
- At-risk count   : {kpis.get('atRiskCount')}

AT-RISK STUDENTS:
{at_risk_txt}

RECENT ACTIVITY (sample):
{summaries}

Generate a structured report with:
1. Executive summary (3 sentences)
2. Strengths
3. Areas of concern
4. Students requiring intervention (with xAPI-based reasons)
5. Concrete pedagogical recommendations

Respond in Markdown.
"""
        response = await self.groq.chat.completions.create(
            model=GROQ_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.4,
            max_tokens=1500,
        )
        return response.choices[0].message.content

    # ── Personalized recommendations ──────────────────────────

    async def recommend(self, email: str, student_statements: List[dict]) -> dict:
        history = "\n".join(self._statement_to_text(s) for s in student_statements[:20])

        prompt = f"""You are a pedagogical recommendation system.

xAPI activity history for student {email}:
{history}

Generate 3 personalized resource or activity recommendations for this student.
Base them on their weaknesses (verbs: "failed", low scores) and strengths (verbs: "completed", "passed").
For each recommendation: title, type (video/quiz/exercise), justification based on the data.
Respond in structured JSON only.
"""
        response = await self.groq.chat.completions.create(
            model=GROQ_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.4,
            max_tokens=600,
        )
        text = response.choices[0].message.content
        try:
            json_match = re.search(r'\[.*\]', text, re.DOTALL)
            recs = json.loads(json_match.group()) if json_match else []
        except Exception:
            recs = [{"title": text, "type": "suggestion", "justification": "Based on xAPI history"}]

        return {"email": email, "recommendations": recs, "model": GROQ_MODEL}
