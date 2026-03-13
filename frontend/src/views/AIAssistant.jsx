// src/views/AIAssistant.jsx
import { useState, useRef, useEffect } from "react";
import { api } from "../api/client";

const SUGGESTIONS = [
  "Which students are at risk of failing this week?",
  "What is the most difficult module according to xAPI data?",
  "Give me a summary of activity over the last 7 days",
  "Which students haven't accessed the course in 5+ days?",
  "Compare performance across Moodle and Canvas platforms",
];

export default function AIAssistant({ courseId }) {
  const [messages,      setMessages]      = useState([
    { role: "assistant", content: "Hello! I'm your AI pedagogical assistant.\n\nI can analyse your students' xAPI data to help you:\n- 🔍 Identify at-risk students\n- 📊 Summarise course activity\n- 📝 Generate automatic reports\n- 💡 Recommend interventions\n\nAsk me a question about your data!" }
  ]);
  const [input,         setInput]         = useState("");
  const [loading,       setLoading]       = useState(false);
  const [reportType,    setReportType]    = useState("weekly");
  const [reportLoading, setReportLoading] = useState(false);
  const [report,        setReport]        = useState(null);
  const [tab,           setTab]           = useState("chat");
  const bottomRef = useRef(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  async function sendMessage(text) {
    const q = text || input.trim();
    if (!q) return;
    setInput("");
    setMessages(prev => [...prev, { role: "user", content: q }]);
    setLoading(true);
    try {
      const res = await api.askAI(q, courseId);
      setMessages(prev => [...prev, {
        role: "assistant",
        content: res.answer,
        meta: { sources: res.sources_used, model: res.model }
      }]);
    } catch {
      setMessages(prev => [...prev, {
        role: "assistant",
        content: "⚠️ Cannot reach the AI API. Make sure the backend is deployed and GROQ_API_KEY is configured."
      }]);
    } finally {
      setLoading(false);
    }
  }

  async function generateReport() {
    setReportLoading(true);
    setReport(null);
    try {
      const res = await api.generateReport(courseId || "math101", reportType);
      setReport(res.report);
    } catch {
      setReport("❌ Error generating report. Check backend connection.");
    } finally {
      setReportLoading(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

      {/* Header */}
      <div style={{ ...card, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <div style={{ fontFamily: "'Syne',sans-serif", fontSize: 18, fontWeight: 800, color: "#00e5ff" }}>
            🤖 AI Pedagogical Assistant
          </div>
          <div style={{ fontSize: 12, color: "#475569", marginTop: 2 }}>
            Powered by <strong style={{ color: "#a78bfa" }}>Groq · Llama 3.3 70B</strong> + <strong style={{ color: "#10b981" }}>RAG over your xAPI data</strong> · Free
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {["chat", "report"].map(t => (
            <button key={t} style={{ ...btn, ...(tab === t ? btnActive : {}) }} onClick={() => setTab(t)}>
              {t === "chat" ? "💬 Chat" : "📄 Auto Report"}
            </button>
          ))}
        </div>
      </div>

      {/* ── CHAT TAB ── */}
      {tab === "chat" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>

          {/* Suggestions */}
          <div style={card}>
            <div style={{ fontSize: 11, color: "#475569", marginBottom: 10, textTransform: "uppercase", letterSpacing: "1px" }}>
              💡 Suggested questions
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {SUGGESTIONS.map((s, i) => (
                <button key={i} onClick={() => sendMessage(s)}
                  style={{ background: "rgba(0,229,255,.06)", border: "1px solid rgba(0,229,255,.15)",
                    color: "#94a3b8", borderRadius: 20, padding: "6px 14px", fontSize: 12,
                    cursor: "pointer", fontFamily: "'DM Sans',sans-serif" }}>
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Messages */}
          <div style={{ ...card, minHeight: 320, maxHeight: 460, overflowY: "auto", display: "flex", flexDirection: "column", gap: 16 }}>
            {messages.map((m, i) => (
              <div key={i} style={{ display: "flex", gap: 10, justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
                {m.role === "assistant" && (
                  <div style={{ width: 32, height: 32, borderRadius: "50%", background: "rgba(124,58,237,.2)", border: "1px solid rgba(124,58,237,.4)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, flexShrink: 0 }}>
                    🤖
                  </div>
                )}
                <div style={{
                  maxWidth: "72%",
                  background: m.role === "user" ? "rgba(0,229,255,.1)" : "rgba(255,255,255,.04)",
                  border: `1px solid ${m.role === "user" ? "rgba(0,229,255,.2)" : "#1e2d4a"}`,
                  borderRadius: m.role === "user" ? "16px 16px 4px 16px" : "4px 16px 16px 16px",
                  padding: "12px 16px", fontSize: 13, lineHeight: 1.6, color: "#cbd5e1", whiteSpace: "pre-wrap",
                }}>
                  {m.content}
                  {m.meta && (
                    <div style={{ marginTop: 8, fontSize: 10, color: "#334155", display: "flex", gap: 8 }}>
                      <span style={metaChip}>🔍 {m.meta.sources} xAPI sources</span>
                      <span style={metaChip}>⚡ {m.meta.model}</span>
                    </div>
                  )}
                </div>
                {m.role === "user" && (
                  <div style={{ width: 32, height: 32, borderRadius: "50%", background: "linear-gradient(135deg,#7c3aed,#00e5ff)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, flexShrink: 0 }}>
                    PB
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <div style={{ fontSize: 22 }}>🤖</div>
                <div style={{ color: "#475569", fontSize: 13 }}>Analysing xAPI data<span style={{ animation: "blink 1s infinite" }}>...</span></div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div style={{ ...card, display: "flex", gap: 10 }}>
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendMessage()}
              placeholder="e.g. Which students are struggling the most?"
              style={{ flex: 1, background: "#080d1a", border: "1px solid #1e2d4a",
                color: "#e2e8f0", borderRadius: 8, padding: "10px 14px",
                fontSize: 13, fontFamily: "'DM Sans',sans-serif", outline: "none" }}
            />
            <button
              onClick={() => sendMessage()}
              disabled={loading || !input.trim()}
              style={{ ...btn, ...btnActive, padding: "10px 20px", opacity: loading || !input.trim() ? 0.5 : 1 }}>
              {loading ? "⏳" : "Send →"}
            </button>
          </div>
        </div>
      )}

      {/* ── REPORT TAB ── */}
      {tab === "report" && (
        <div style={card}>
          <div style={{ fontSize: 14, fontWeight: 700, color: "#e2e8f0", marginBottom: 16 }}>
            📄 Automatic Report Generation
          </div>
          <div style={{ fontSize: 12, color: "#475569", marginBottom: 20 }}>
            The LLM analyses your xAPI data and generates a structured pedagogical report in Markdown.
          </div>
          <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
            {[["weekly", "Weekly Report"], ["monthly", "Monthly Report"], ["at_risk", "At-Risk Report"]].map(([v, l]) => (
              <button key={v} style={{ ...btn, ...(reportType === v ? btnActive : {}) }} onClick={() => setReportType(v)}>
                {l}
              </button>
            ))}
          </div>
          <button onClick={generateReport} disabled={reportLoading}
            style={{ ...btn, ...btnActive, marginBottom: 20, opacity: reportLoading ? 0.6 : 1 }}>
            {reportLoading ? "⏳ Generating (Groq LLM)…" : "🚀 Generate Report"}
          </button>
          {report && (
            <div style={{ background: "#080d1a", border: "1px solid #1e2d4a", borderRadius: 8, padding: 20, fontSize: 13, lineHeight: 1.8, color: "#cbd5e1", whiteSpace: "pre-wrap" }}>
              {report}
            </div>
          )}
        </div>
      )}

      {/* AI stack info */}
      <div style={{ ...card, background: "rgba(124,58,237,.06)", borderColor: "rgba(124,58,237,.2)" }}>
        <div style={{ fontSize: 11, color: "#7c3aed", fontWeight: 700, marginBottom: 8 }}>🏗️ AI ARCHITECTURE</div>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          {[
            ["RAG Retrieval",  "ChromaDB (free)",              "Indexes xAPI statements and retrieves the most relevant ones"],
            ["LLM",            "Groq · Llama 3.3 70B (free)",  "Generates natural language answers"],
            ["Embeddings",     "ChromaDB embeddings (free)",   "Vectorises statements for semantic search"],
            ["Reports",        "FastAPI + Groq (free)",        "Orchestrates the full RAG pipeline"],
          ].map(([name, tool, desc]) => (
            <div key={name} style={{ flex: "1 1 180px", background: "rgba(0,0,0,.3)", borderRadius: 8, padding: "10px 14px" }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#a78bfa" }}>{name}</div>
              <div style={{ fontSize: 11, color: "#10b981", margin: "2px 0" }}>{tool}</div>
              <div style={{ fontSize: 10, color: "#475569" }}>{desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const card     = { background: "#0c1425", border: "1px solid #1e2d4a", borderRadius: 12, padding: 20 };
const btn      = { background: "rgba(255,255,255,.04)", border: "1px solid #1e2d4a", color: "#94a3b8", borderRadius: 8, padding: "8px 16px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "'DM Sans',sans-serif" };
const btnActive= { background: "rgba(0,229,255,.1)", borderColor: "rgba(0,229,255,.3)", color: "#00e5ff" };
const metaChip = { background: "rgba(255,255,255,.05)", border: "1px solid #1e2d4a", borderRadius: 4, padding: "2px 6px" };
