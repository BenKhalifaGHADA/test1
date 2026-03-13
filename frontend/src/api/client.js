// src/api/client.js
// All HTTP calls to the FastAPI backend are centralized here

const BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

async function get(path) {
  const r = await fetch(`${BASE}${path}`);
  if (!r.ok) throw new Error(`API error ${r.status}: ${path}`);
  return r.json();
}

async function post(path, body) {
  const r = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`API error ${r.status}: ${path}`);
  return r.json();
}

// ── Analytics ─────────────────────────────────────────────────
export const api = {
  getKPIs:       (courseId) => get(`/api/kpis${courseId ? `?course_id=${courseId}` : ""}`),
  getStudents:   (courseId) => get(`/api/students${courseId ? `?course_id=${courseId}` : ""}`),
  getActivity:   (days = 7) => get(`/api/activity?days=${days}`),
  getVerbs:      ()         => get("/api/verbs"),
  getAlerts:     ()         => get("/api/alerts"),
  getStatements: (n = 20)   => get(`/api/statements/recent?limit=${n}`),
  getHealth:     ()         => get("/health"),

  // ── AI ────────────────────────────────────────────────────
  askAI:              (question, courseId) => post("/api/ai/ask", { question, course_id: courseId }),
  generateReport:     (courseId, type)     => post("/api/ai/report", { course_id: courseId, report_type: type }),
  getRecommendations: (email)              => get(`/api/ai/recommendations/${encodeURIComponent(email)}`),
};
