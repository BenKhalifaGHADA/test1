// src/views/Alerts.jsx
import { useState, useEffect } from "react";
import { api } from "../api/client";

export default function Alerts({ courseId }) {
  const [alerts,    setAlerts]    = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [contacted, setContacted] = useState(new Set());

  useEffect(() => {
    api.getAlerts(courseId)
      .then(setAlerts)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [courseId]);

  const high   = alerts.filter(a => a.risk_level === "high");
  const medium = alerts.filter(a => a.risk_level === "medium");

  if (loading) return <div style={{ padding: 40, color: "#475569", textAlign: "center" }}>Running ML analysis…</div>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

      {/* KPI row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 16 }}>
        <div style={{ ...card, borderColor: "rgba(239,68,68,.3)", background: "rgba(239,68,68,.05)" }}>
          <div style={{ fontSize: 10, color: "#ef4444", textTransform: "uppercase", letterSpacing: "1.5px" }}>HIGH RISK</div>
          <div style={{ fontFamily: "'Syne',sans-serif", fontSize: 40, fontWeight: 800, color: "#ef4444" }}>{high.length}</div>
          <div style={{ fontSize: 11, color: "#475569" }}>Urgent intervention needed</div>
        </div>
        <div style={{ ...card, borderColor: "rgba(245,158,11,.3)", background: "rgba(245,158,11,.05)" }}>
          <div style={{ fontSize: 10, color: "#f59e0b", textTransform: "uppercase", letterSpacing: "1.5px" }}>MEDIUM RISK</div>
          <div style={{ fontFamily: "'Syne',sans-serif", fontSize: 40, fontWeight: 800, color: "#f59e0b" }}>{medium.length}</div>
          <div style={{ fontSize: 11, color: "#475569" }}>Monitor closely</div>
        </div>
        <div style={{ ...card, borderColor: "rgba(0,229,255,.2)" }}>
          <div style={{ fontSize: 10, color: "#00e5ff", textTransform: "uppercase", letterSpacing: "1.5px" }}>ML Method</div>
          <div style={{ fontFamily: "'Syne',sans-serif", fontSize: 18, fontWeight: 800, color: "#00e5ff", marginTop: 8 }}>xAPI Rules</div>
          <div style={{ fontSize: 11, color: "#475569", marginTop: 4 }}>Inactivity + score + trend</div>
        </div>
      </div>

      {/* Alert list */}
      {alerts.length === 0 ? (
        <div style={{ ...card, textAlign: "center", padding: 40, color: "#475569" }}>
          ✅ No at-risk students detected
        </div>
      ) : (
        <div style={card}>
          <div style={{ fontWeight: 700, fontSize: 14, color: "#e2e8f0", marginBottom: 16 }}>
            🚨 Students requiring intervention
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {alerts.map((a, i) => (
              <div key={i} style={{
                display: "flex", alignItems: "flex-start", gap: 14,
                padding: 16, borderRadius: 10,
                background: a.risk_level === "high" ? "rgba(239,68,68,.06)" : "rgba(245,158,11,.05)",
                border: `1px solid ${a.risk_level === "high" ? "rgba(239,68,68,.25)" : "rgba(245,158,11,.2)"}`,
              }}>
                <div style={{ fontSize: 28 }}>{a.risk_level === "high" ? "🔴" : "🟡"}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, color: "#e2e8f0" }}>{a.name}</div>
                  <div style={{ fontSize: 11, color: "#475569", marginBottom: 8 }}>{a.email}</div>
                  {/* Reasons */}
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
                    {(a.reasons || []).map((r, j) => (
                      <span key={j} style={{ background: "rgba(255,255,255,.05)", border: "1px solid #1e2d4a", borderRadius: 4, padding: "3px 8px", fontSize: 11, color: "#94a3b8" }}>
                        {r}
                      </span>
                    ))}
                  </div>
                  {/* Stats */}
                  <div style={{ display: "flex", gap: 16, fontSize: 11, color: "#475569", marginBottom: 12 }}>
                    <span>⏰ Inactive: <strong style={{ color: "#94a3b8" }}>{a.days_inactive}d</strong></span>
                    {a.avg_score && <span>📊 Score: <strong style={{ color: "#94a3b8" }}>{a.avg_score}/100</strong></span>}
                    <span>📋 Events: <strong style={{ color: "#94a3b8" }}>{a.total_events}</strong></span>
                  </div>
                  {/* Actions */}
                  {!contacted.has(a.email) ? (
                    <div style={{ display: "flex", gap: 8 }}>
                      <button style={{ ...btn, ...btnRed }} onClick={() => setContacted(s => new Set([...s, a.email]))}>
                        📧 Send reminder
                      </button>
                      <button style={{ ...btn, ...btnBlue }}>📅 Schedule meeting</button>
                    </div>
                  ) : (
                    <div style={{ fontSize: 12, color: "#10b981" }}>✓ Intervention recorded</div>
                  )}
                </div>
                {/* Risk score badge */}
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontFamily: "'Syne',sans-serif", fontSize: 26, fontWeight: 800,
                    color: a.risk_level === "high" ? "#ef4444" : "#f59e0b" }}>
                    {Math.round(a.risk_score * 100)}%
                  </div>
                  <div style={{ fontSize: 9, color: "#475569" }}>risk<br/>score</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ML explanation */}
      <div style={{ ...card, borderColor: "rgba(16,185,129,.2)", background: "rgba(16,185,129,.04)" }}>
        <div style={{ fontSize: 11, color: "#10b981", fontWeight: 700, marginBottom: 8 }}>🧠 HOW AT-RISK DETECTION WORKS</div>
        <div style={{ fontSize: 12, color: "#475569", lineHeight: 1.7 }}>
          The model analyses each student's xAPI statements and computes a 0–1 risk score based on:
          <strong style={{ color: "#94a3b8" }}> inactivity (≥5d = +0.4)</strong> ·
          <strong style={{ color: "#94a3b8" }}> avg. score (&lt;50 = +0.35)</strong> ·
          <strong style={{ color: "#94a3b8" }}> negative trend (-10pts = +0.15)</strong> ·
          <strong style={{ color: "#94a3b8" }}> failure rate (&gt;50% = +0.1)</strong>
          <br />Module: <code style={{ color: "#10b981" }}>backend/at_risk.py</code> · Extensible with scikit-learn RandomForest.
        </div>
      </div>
    </div>
  );
}

const card   = { background: "#0c1425", border: "1px solid #1e2d4a", borderRadius: 12, padding: 20 };
const btn    = { border: "1px solid", borderRadius: 7, padding: "7px 14px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "'DM Sans',sans-serif" };
const btnRed = { background: "rgba(239,68,68,.1)", borderColor: "rgba(239,68,68,.3)", color: "#ef4444" };
const btnBlue= { background: "rgba(0,229,255,.08)", borderColor: "rgba(0,229,255,.2)", color: "#00e5ff" };
