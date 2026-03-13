// src/views/Statements.jsx
import { useState, useEffect } from "react";
import { api } from "../api/client";

const VERB_COLORS = {
  completed: "#10b981", passed: "#a78bfa", attempted: "#00e5ff",
  failed: "#ef4444", accessed: "#f59e0b", launched: "#f59e0b",
  experienced: "#64748b", progressed: "#3b82f6",
};

export default function Statements({ courseId }) {
  const [statements, setStatements] = useState([]);
  const [selected,   setSelected]   = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [count,      setCount]      = useState(20);

  const load = (n) => {
    setLoading(true);
    api.getStatements(n, courseId)
      .then(setStatements)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(count); }, [courseId, count]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

      {/* Header */}
      <div style={{ ...card, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14, color: "#e2e8f0" }}>📋 xAPI Statement Explorer</div>
          <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>
            Raw statements stored in <strong style={{ color: "#10b981" }}>TRAX LRS</strong> ·
            Endpoint: <code style={{ color: "#00e5ff", fontSize: 10 }}>GET /xapi/statements</code>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {[10, 20, 50].map(n => (
            <button key={n} style={{ ...btn, ...(count === n ? btnActive : {}) }} onClick={() => setCount(n)}>
              Last {n}
            </button>
          ))}
          <button style={{ ...btn, ...btnActive }} onClick={() => load(count)}>⟳ Refresh</button>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>

        {/* Statement list */}
        <div style={card}>
          <div style={{ fontWeight: 700, fontSize: 13, color: "#e2e8f0", marginBottom: 12 }}>
            Statements ({statements.length})
          </div>
          {loading ? (
            <div style={{ color: "#475569", fontSize: 13 }}>Loading…</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 500, overflowY: "auto" }}>
              {statements.map((s, i) => {
                const verb  = s.verb?.id?.split("/").pop() || "?";
                const actor = s.actor?.mbox?.replace("mailto:", "") || s.actor?.name || "?";
                const obj   = s.object?.definition?.name?.["en-US"] || s.object?.id?.split("/").pop() || "?";
                return (
                  <div key={i} onClick={() => setSelected(s)} style={{
                    padding: "10px 14px", borderRadius: 8, cursor: "pointer",
                    background: selected?.id === s.id ? "rgba(0,229,255,.08)" : "rgba(255,255,255,.02)",
                    border: `1px solid ${selected?.id === s.id ? "rgba(0,229,255,.3)" : "#1e2d4a"}`,
                  }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                      <span style={{
                        color: VERB_COLORS[verb] || "#64748b",
                        border: `1px solid ${(VERB_COLORS[verb] || "#64748b")}44`,
                        background: `${(VERB_COLORS[verb] || "#64748b")}14`,
                        borderRadius: 4, padding: "1px 7px", fontSize: 10, fontFamily: "monospace", fontWeight: 700,
                      }}>{verb}</span>
                      <span style={{ fontSize: 11, color: "#e2e8f0", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>{obj}</span>
                    </div>
                    <div style={{ fontSize: 10, color: "#475569" }}>
                      👤 {actor.split("@")[0]} · 🕐 {s.timestamp?.slice(0, 10) || "?"}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* JSON detail */}
        <div style={card}>
          <div style={{ fontWeight: 700, fontSize: 13, color: "#e2e8f0", marginBottom: 12 }}>
            JSON Detail {selected ? "— Selected statement" : "— Click a statement"}
          </div>
          {selected ? (
            <pre style={{
              background: "#080d1a", border: "1px solid #1e2d4a",
              borderRadius: 8, padding: 16, fontSize: 11, lineHeight: 1.7,
              color: "#94a3b8", overflow: "auto", maxHeight: 480,
              fontFamily: "'Space Mono',monospace",
            }}>
              <SyntaxJSON data={selected} />
            </pre>
          ) : (
            <div style={{ color: "#334155", fontSize: 13, textAlign: "center", padding: 40 }}>
              ← Select a statement to view the full xAPI JSON
            </div>
          )}
        </div>
      </div>

      {/* xAPI format reference */}
      <div style={{ ...card, borderColor: "rgba(0,229,255,.15)", background: "rgba(0,229,255,.03)" }}>
        <div style={{ fontSize: 11, color: "#00e5ff", fontWeight: 700, marginBottom: 8 }}>📐 xAPI FORMAT — Actor · Verb · Object</div>
        <div style={{ display: "flex", gap: 16, fontSize: 11, color: "#475569" }}>
          <span><strong style={{ color: "#94a3b8" }}>Actor</strong>: the learner (mbox email)</span>
          <span><strong style={{ color: "#94a3b8" }}>Verb</strong>: the action (ADL IRI)</span>
          <span><strong style={{ color: "#94a3b8" }}>Object</strong>: the resource / activity</span>
          <span><strong style={{ color: "#94a3b8" }}>Result</strong>: score, success, duration</span>
          <span><strong style={{ color: "#94a3b8" }}>Context</strong>: platform, course</span>
        </div>
      </div>
    </div>
  );
}

function SyntaxJSON({ data }) {
  const json = JSON.stringify(data, null, 2);
  const colored = json
    .replace(/"([^"]+)":/g, '<span style="color:#7dd3fc">"$1"</span>:')
    .replace(/: "([^"]+)"/g, ': <span style="color:#86efac">"$1"</span>')
    .replace(/: (true|false)/g, ': <span style="color:#c084fc">$1</span>')
    .replace(/: (\d+\.?\d*)/g, ': <span style="color:#fca5a5">$1</span>');
  return <span dangerouslySetInnerHTML={{ __html: colored }} />;
}

const card     = { background: "#0c1425", border: "1px solid #1e2d4a", borderRadius: 12, padding: 20 };
const btn      = { background: "rgba(255,255,255,.04)", border: "1px solid #1e2d4a", color: "#64748b", borderRadius: 7, padding: "7px 14px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "'DM Sans',sans-serif" };
const btnActive= { background: "rgba(0,229,255,.1)", borderColor: "rgba(0,229,255,.3)", color: "#00e5ff" };
