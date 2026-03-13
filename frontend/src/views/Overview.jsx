// src/views/Overview.jsx
import { useState, useEffect } from "react";
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { api } from "../api/client";

const COLORS = ["#00e5ff", "#7c3aed", "#10b981", "#f59e0b", "#ef4444"];

function KPICard({ label, value, change, color, icon }) {
  return (
    <div style={{ ...card, borderColor: color + "33", position: "relative", overflow: "hidden" }}>
      <div style={{ position: "absolute", top: -20, right: -20, fontSize: 60, opacity: .06 }}>{icon}</div>
      <div style={{ fontSize: 10, color: "#475569", textTransform: "uppercase", letterSpacing: "1.5px", marginBottom: 8 }}>{label}</div>
      <div style={{ fontFamily: "'Syne',sans-serif", fontSize: 34, fontWeight: 800, color, lineHeight: 1 }}>
        {value ?? <span style={{ fontSize: 20, color: "#334155" }}>…</span>}
      </div>
      {change && (
        <div style={{ fontSize: 11, color: change.startsWith("+") ? "#10b981" : "#ef4444", marginTop: 6 }}>
          {change}
        </div>
      )}
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: "#0c1425", border: "1px solid #1e2d4a", borderRadius: 8, padding: "8px 14px" }}>
      <div style={{ fontSize: 11, color: "#64748b", marginBottom: 4 }}>{label}</div>
      {payload.map(p => (
        <div key={p.name} style={{ fontSize: 13, fontWeight: 700, color: p.color }}>{p.value} statements</div>
      ))}
    </div>
  );
};

export default function Overview({ courseId }) {
  const [kpis,    setKpis]    = useState(null);
  const [activity,setActivity]= useState([]);
  const [verbs,   setVerbs]   = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.getKPIs(courseId),
      api.getActivity(14),
      api.getVerbs(),
    ]).then(([k, a, v]) => {
      setKpis(k);
      setActivity(a);
      setVerbs(v.slice(0, 8));
    }).catch(console.error)
      .finally(() => setLoading(false));
  }, [courseId]);

  if (loading) return <Loader />;

  return (
    <div>
      {/* KPI Row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16, marginBottom: 24 }}>
        <KPICard label="Active Students"   value={kpis?.activeStudents}  color="#00e5ff" icon="👥" change="+4 this week" />
        <KPICard label="Completion Rate"   value={kpis?.completionRate && `${kpis.completionRate}%`} color="#10b981" icon="✅" change="+5% this month" />
        <KPICard label="Average Score"     value={kpis?.avgScore}        color="#7c3aed" icon="📊" change="+2.1 pts" />
        <KPICard label="At-Risk Students"  value={kpis?.atRiskCount}     color="#ef4444" icon="⚠️" change="View alerts →" />
      </div>

      {/* Charts Row */}
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16, marginBottom: 16 }}>

        {/* Line chart — daily activity */}
        <div style={card}>
          <div style={cardTitle}>📈 xAPI Activity — Last 14 days</div>
          <div style={{ fontSize: 11, color: "#475569", marginBottom: 16 }}>
            Number of statements received by TRAX LRS
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={activity}>
              <XAxis dataKey="date" tick={{ fontSize: 9, fill: "#475569" }}
                tickFormatter={d => d.slice(5)} />
              <YAxis tick={{ fontSize: 9, fill: "#475569" }} />
              <Tooltip content={<CustomTooltip />} />
              <Line type="monotone" dataKey="count" stroke="#00e5ff"
                strokeWidth={2.5} dot={false} activeDot={{ r: 5, fill: "#00e5ff" }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Donut — verb distribution */}
        <div style={card}>
          <div style={cardTitle}>🔤 xAPI Verb Distribution</div>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={verbs} dataKey="count" nameKey="verb"
                cx="50%" cy="50%" innerRadius={50} outerRadius={80}
                paddingAngle={3}>
                {verbs.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(v, n) => [v, n]}
                contentStyle={{ background: "#0c1425", border: "1px solid #1e2d4a", borderRadius: 8, fontSize: 12 }} />
              <Legend iconType="circle" iconSize={8}
                formatter={v => <span style={{ color: "#94a3b8", fontSize: 11 }}>{v}</span>} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bar chart — verb frequency */}
      <div style={card}>
        <div style={cardTitle}>📊 xAPI Verbs by Frequency</div>
        <div style={{ fontSize: 11, color: "#475569", marginBottom: 16 }}>
          Based on ADL standards — <code style={{ color: "#00e5ff" }}>adlnet.gov/expapi/verbs/</code>
        </div>
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={verbs} layout="vertical">
            <XAxis type="number" tick={{ fontSize: 9, fill: "#475569" }} />
            <YAxis dataKey="verb" type="category" tick={{ fontSize: 11, fill: "#94a3b8" }} width={80} />
            <Tooltip contentStyle={{ background: "#0c1425", border: "1px solid #1e2d4a", borderRadius: 8, fontSize: 12 }} />
            <Bar dataKey="count" radius={[0, 4, 4, 0]}>
              {verbs.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

const card = { background: "#0c1425", border: "1px solid #1e2d4a", borderRadius: 12, padding: 20 };
const cardTitle = { fontWeight: 700, fontSize: 14, color: "#e2e8f0", marginBottom: 4 };

function Loader() {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 300, flexDirection: "column", gap: 12 }}>
      <div style={{ fontSize: 32, animation: "spin 1s linear infinite" }}>⚡</div>
      <div style={{ color: "#475569", fontSize: 13 }}>Loading data from LRS…</div>
    </div>
  );
}
