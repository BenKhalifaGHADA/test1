// src/App.jsx
import { useState, useEffect } from "react";
import Overview    from "./views/Overview";
import Students    from "./views/Students";
import Alerts      from "./views/Alerts";
import AIAssistant from "./views/AIAssistant";
import Statements  from "./views/Statements";
import { api }     from "./api/client";

const NAV = [
  { id: "overview",   icon: "📊", label: "Overview" },
  { id: "students",   icon: "👥", label: "Students",     badge: "at-risk" },
  { id: "alerts",     icon: "🚨", label: "Alerts",       badge: "alerts" },
  { id: "ai",         icon: "🤖", label: "AI Assistant", tag: "NEW" },
  { id: "statements", icon: "📋", label: "xAPI Explorer" },
];

export default function App() {
  const [view,       setView]       = useState("overview");
  const [lrsStatus,  setLrsStatus]  = useState("checking");
  const [alertCount, setAlertCount] = useState(0);
  const [atRisk,     setAtRisk]     = useState(0);
  const [course,     setCourse]     = useState(null);

  useEffect(() => {
    api.getHealth()
      .then(h => setLrsStatus(h.lrs === "connected" ? "ok" : "error"))
      .catch(() => setLrsStatus("error"));
    api.getAlerts()
      .then(a => setAlertCount(a.length))
      .catch(() => {});
    api.getKPIs(course)
      .then(k => setAtRisk(k.atRiskCount || 0))
      .catch(() => {});
  }, [course]);

  const views = {
    overview: Overview, students: Students,
    alerts: Alerts, ai: AIAssistant, statements: Statements,
  };
  const ActiveView = views[view] || Overview;

  return (
    <div style={styles.root}>
      {/* SIDEBAR */}
      <aside style={styles.sidebar}>
        <div style={styles.logo}>
          <div style={styles.logoMark}>⚡</div>
          <div>
            <div style={styles.logoText}>EduTrack</div>
            <div style={styles.logoSub}>xAPI · AI · Analytics</div>
          </div>
        </div>

        <nav style={styles.nav}>
          <div style={styles.navSection}>DASHBOARD</div>
          {NAV.map(item => {
            const count = item.badge === "alerts"  ? alertCount
                        : item.badge === "at-risk" ? atRisk : 0;
            return (
              <button
                key={item.id}
                style={{ ...styles.navItem, ...(view === item.id ? styles.navActive : {}) }}
                onClick={() => setView(item.id)}
              >
                <span style={styles.navIcon}>{item.icon}</span>
                <span style={styles.navLabel}>{item.label}</span>
                {count > 0 && <span style={styles.badge}>{count}</span>}
                {item.tag && <span style={styles.newTag}>{item.tag}</span>}
              </button>
            );
          })}
        </nav>

        <div style={styles.sideFooter}>
          <div style={{
            ...styles.lrsIndicator,
            background:   lrsStatus === "ok" ? "rgba(16,185,129,.12)" : "rgba(239,68,68,.12)",
            borderColor:  lrsStatus === "ok" ? "rgba(16,185,129,.3)"  : "rgba(239,68,68,.3)",
          }}>
            <span style={{
              ...styles.lrsDot,
              background: lrsStatus === "ok" ? "#10b981" : "#ef4444",
            }}/>
            <span style={{ color: lrsStatus === "ok" ? "#10b981" : "#ef4444", fontSize: 11 }}>
              TRAX LRS {lrsStatus === "ok" ? "· Connected" : "· Demo mode"}
            </span>
          </div>
          <div style={styles.stackBadge}>
            100% free stack · Vercel + Railway + Groq
          </div>
        </div>
      </aside>

      {/* MAIN */}
      <main style={styles.main}>
        {/* TOPBAR */}
        <header style={styles.topbar}>
          <div>
            <div style={styles.pageTitle}>
              {NAV.find(n => n.id === view)?.icon}{" "}
              {NAV.find(n => n.id === view)?.label}
            </div>
            <div style={styles.breadcrumb}>
              Teacher Dashboard · Semester 2025-S2
            </div>
          </div>
          <div style={styles.topRight}>
            <select
              style={styles.select}
              onChange={e => setCourse(e.target.value || null)}
            >
              <option value="">All courses</option>
              <option value="math101">Math 101</option>
              <option value="phys201">Physics 201</option>
              <option value="cs101">CS Fundamentals</option>
            </select>
            <div style={styles.avatar}>PB</div>
          </div>
        </header>

        {/* CONTENT */}
        <div style={styles.content}>
          <ActiveView courseId={course} />
        </div>
      </main>
    </div>
  );
}

const styles = {
  root:         { display:"flex", minHeight:"100vh", background:"#080d1a", color:"#e2e8f0", fontFamily:"'DM Sans',sans-serif" },
  sidebar:      { width:240, background:"#0c1425", borderRight:"1px solid #1e2d4a", display:"flex", flexDirection:"column", position:"fixed", top:0, bottom:0, left:0, zIndex:100 },
  logo:         { padding:"22px 20px", borderBottom:"1px solid #1e2d4a", display:"flex", alignItems:"center", gap:12 },
  logoMark:     { fontSize:26, width:40, height:40, background:"rgba(0,229,255,.1)", borderRadius:10, display:"flex", alignItems:"center", justifyContent:"center", border:"1px solid rgba(0,229,255,.2)" },
  logoText:     { fontFamily:"'Syne',sans-serif", fontSize:18, fontWeight:800, color:"#00e5ff", letterSpacing:"-0.5px" },
  logoSub:      { fontSize:9, color:"#475569", letterSpacing:"1.5px", textTransform:"uppercase", marginTop:2 },
  nav:          { flex:1, padding:"16px 0", overflowY:"auto" },
  navSection:   { padding:"6px 20px 8px", fontSize:9, letterSpacing:"2px", color:"#334155", fontWeight:700 },
  navItem:      { display:"flex", alignItems:"center", gap:10, width:"100%", padding:"10px 20px", background:"none", border:"none", color:"#94a3b8", cursor:"pointer", fontSize:13, fontFamily:"'DM Sans',sans-serif", textAlign:"left", transition:"all .2s", borderLeft:"3px solid transparent" },
  navActive:    { background:"rgba(0,229,255,.07)", color:"#00e5ff", borderLeftColor:"#00e5ff" },
  navIcon:      { fontSize:16, width:22, textAlign:"center" },
  navLabel:     { flex:1 },
  badge:        { background:"#ef4444", color:"#fff", fontSize:9, fontWeight:700, padding:"2px 6px", borderRadius:10 },
  newTag:       { background:"rgba(124,58,237,.3)", color:"#a78bfa", fontSize:9, fontWeight:700, padding:"2px 6px", borderRadius:4, border:"1px solid rgba(124,58,237,.4)" },
  sideFooter:   { padding:"16px 20px", borderTop:"1px solid #1e2d4a", display:"flex", flexDirection:"column", gap:8 },
  lrsIndicator: { display:"flex", alignItems:"center", gap:6, padding:"6px 10px", borderRadius:6, border:"1px solid" },
  lrsDot:       { width:6, height:6, borderRadius:"50%", animation:"pulse 2s infinite" },
  stackBadge:   { fontSize:9, color:"#334155", textAlign:"center", lineHeight:1.4 },
  main:         { marginLeft:240, flex:1, display:"flex", flexDirection:"column", minHeight:"100vh" },
  topbar:       { height:58, background:"#0c1425", borderBottom:"1px solid #1e2d4a", display:"flex", alignItems:"center", justifyContent:"space-between", padding:"0 28px", position:"sticky", top:0, zIndex:50 },
  pageTitle:    { fontFamily:"'Syne',sans-serif", fontSize:15, fontWeight:800, color:"#e2e8f0" },
  breadcrumb:   { fontSize:11, color:"#475569", marginTop:1 },
  topRight:     { display:"flex", alignItems:"center", gap:14 },
  select:       { background:"#1a2744", border:"1px solid #1e2d4a", color:"#94a3b8", borderRadius:7, padding:"6px 12px", fontSize:12, fontFamily:"'DM Sans',sans-serif", cursor:"pointer" },
  avatar:       { width:34, height:34, borderRadius:"50%", background:"linear-gradient(135deg,#7c3aed,#00e5ff)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:11, fontWeight:800, color:"#fff", cursor:"pointer" },
  content:      { padding:"24px 28px", flex:1 },
};
