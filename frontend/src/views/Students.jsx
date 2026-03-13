// src/views/Students.jsx
import { useState, useEffect } from "react";
import { api } from "../api/client";

const RISK_STYLE = {
  high:   { background: "rgba(239,68,68,.1)",  color: "#ef4444", border: "1px solid rgba(239,68,68,.3)" },
  medium: { background: "rgba(245,158,11,.1)", color: "#f59e0b", border: "1px solid rgba(245,158,11,.3)" },
  low:    { background: "rgba(16,185,129,.1)", color: "#10b981", border: "1px solid rgba(16,185,129,.3)" },
};

export default function Students({ courseId }) {
  const [students, setStudents] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [search,   setSearch]   = useState("");
  const [sort,     setSort]     = useState("daysInactive");

  useEffect(() => {
    api.getStudents(courseId)
      .then(setStudents)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [courseId]);

  const filtered = students
    .filter(s => s.email.includes(search) || s.name?.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (sort === "daysInactive") return b.daysInactive - a.daysInactive;
      if (sort === "avgScore")     return (a.avgScore || 0) - (b.avgScore || 0);
      if (sort === "completion")   return b.completion - a.completion;
      return 0;
    });

  if (loading) return <div style={{ padding: 40, color: "#475569", textAlign: "center" }}>Loading from LRS…</div>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Filters */}
      <div style={{ ...card, display: "flex", gap: 12, alignItems: "center" }}>
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder="🔍 Search students…"
          style={{ flex: 1, background: "#080d1a", border: "1px solid #1e2d4a", color: "#e2e8f0",
            borderRadius: 8, padding: "8px 14px", fontSize: 13, fontFamily: "'DM Sans',sans-serif" }} />
        <select value={sort} onChange={e => setSort(e.target.value)}
          style={{ background: "#080d1a", border: "1px solid #1e2d4a", color: "#94a3b8",
            borderRadius: 8, padding: "8px 12px", fontSize: 12, fontFamily: "'DM Sans',sans-serif" }}>
          <option value="daysInactive">Sort: Inactivity</option>
          <option value="avgScore">Sort: Avg. Score</option>
          <option value="completion">Sort: Completion</option>
        </select>
        <div style={{ fontSize: 12, color: "#475569" }}>{filtered.length} students</div>
      </div>

      {/* Table */}
      <div style={card}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid #1e2d4a" }}>
              {["Student", "Platform", "Inactive", "Completion", "Avg. Score", "Last Verb", "Risk"].map(h => (
                <th key={h} style={{ padding: "10px 14px", fontSize: 10, textTransform: "uppercase",
                  letterSpacing: "1px", color: "#334155", textAlign: "left", fontWeight: 700 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((s, i) => (
              <tr key={i} style={{ borderBottom: "1px solid #0f1a2e" }}>
                <td style={{ padding: "12px 14px" }}>
                  <div style={{ fontWeight: 700, fontSize: 13, color: "#e2e8f0" }}>{s.name}</div>
                  <div style={{ fontSize: 10, color: "#334155" }}>{s.email}</div>
                </td>
                <td style={{ padding: "12px 14px", fontSize: 12, color: "#94a3b8" }}>{s.platform}</td>
                <td style={{ padding: "12px 14px" }}>
                  <span style={{ color: s.daysInactive >= 5 ? "#ef4444" : s.daysInactive >= 3 ? "#f59e0b" : "#10b981",
                    fontWeight: 700, fontSize: 13 }}>
                    {s.daysInactive === 999 ? "—" : `${s.daysInactive}d`}
                  </span>
                </td>
                <td style={{ padding: "12px 14px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div style={{ width: 80, height: 6, background: "#080d1a", borderRadius: 3, overflow: "hidden" }}>
                      <div style={{ width: `${s.completion}%`, height: "100%", borderRadius: 3,
                        background: s.completion > 70 ? "#10b981" : s.completion > 40 ? "#f59e0b" : "#ef4444" }} />
                    </div>
                    <span style={{ fontSize: 11, color: "#64748b" }}>{s.completion}%</span>
                  </div>
                </td>
                <td style={{ padding: "12px 14px", fontWeight: 700, fontSize: 13,
                  color: !s.avgScore ? "#334155" : s.avgScore >= 70 ? "#10b981" : s.avgScore >= 50 ? "#f59e0b" : "#ef4444" }}>
                  {s.avgScore ?? "—"}
                </td>
                <td style={{ padding: "12px 14px" }}>
                  <span style={{ background: "rgba(0,229,255,.08)", border: "1px solid rgba(0,229,255,.15)",
                    color: "#00e5ff", borderRadius: 4, padding: "2px 8px", fontSize: 10, fontFamily: "monospace" }}>
                    {s.topVerb}
                  </span>
                </td>
                <td style={{ padding: "12px 14px" }}>
                  <span style={{ ...RISK_STYLE[s.risk || "low"], borderRadius: 4, padding: "3px 10px", fontSize: 10, fontWeight: 700 }}>
                    {(s.risk || "low").toUpperCase()}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const card = { background: "#0c1425", border: "1px solid #1e2d4a", borderRadius: 12, padding: 20 };
