"use client";
import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { fmtDateTimeIST } from "@/lib/booking-ui";

type Row = {
  id: number; at: string; user_id: string | null; action: string; entity: string; entity_id: string | null;
  old_value: unknown; new_value: unknown; userName: string;
};

export function AuditLogClient({ initialRows, users }: { initialRows: Row[]; users: { id: string; full_name: string }[] }) {
  const [userFilter, setUserFilter] = useState("all");
  const [entityFilter, setEntityFilter] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [expanded, setExpanded] = useState<number | null>(null);

  const entities = useMemo(() => Array.from(new Set(initialRows.map((r) => r.entity))).sort(), [initialRows]);

  const filtered = initialRows.filter((r) => {
    if (userFilter !== "all" && r.user_id !== userFilter) return false;
    if (entityFilter !== "all" && r.entity !== entityFilter) return false;
    if (from && new Date(r.at) < new Date(from)) return false;
    if (to && new Date(r.at) > new Date(`${to}T23:59:59`)) return false;
    return true;
  });

  return (
    <main style={{ padding: 16, maxWidth: 1000, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/home" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Home</Link>
      <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: "10px 0 16px" }}>Audit log</h1>

      <div style={{ display: "flex", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
        <select value={userFilter} onChange={(e) => setUserFilter(e.target.value)} style={inputStyle}>
          <option value="all">All users</option>
          {users.map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
        </select>
        <select value={entityFilter} onChange={(e) => setEntityFilter(e.target.value)} style={inputStyle}>
          <option value="all">All records</option>
          {entities.map((e) => <option key={e} value={e}>{e}</option>)}
        </select>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={inputStyle} />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} style={inputStyle} />
      </div>
      <p style={{ font: "400 11.5px Inter", color: "#635B55", marginBottom: 10 }}>Showing {filtered.length} of the most recent {initialRows.length} entries.</p>

      <div style={{ border: "1px solid #DDD9D0", borderRadius: 10, overflow: "hidden", background: "#FFFFFF" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead><tr style={{ background: "#EFEDE8", textAlign: "left" }}>{["When", "Who", "Action", "Record", ""].map((h) => <th key={h} style={thStyle}>{h}</th>)}</tr></thead>
          <tbody>
            {filtered.map((r) => (
              <Fragment key={r.id}>
                <tr style={{ borderTop: "1px solid #DDD9D0" }}>
                  <td style={tdStyle}>{fmtDateTimeIST(r.at)}</td>
                  <td style={tdStyle}>{r.userName}</td>
                  <td style={tdStyle}><code>{r.action}</code></td>
                  <td style={tdStyle}>{r.entity}{r.entity_id ? ` #${r.entity_id}` : ""}</td>
                  <td style={tdStyle}><button onClick={() => setExpanded(expanded === r.id ? null : r.id)} style={linkBtn}>{expanded === r.id ? "Hide" : "Details"}</button></td>
                </tr>
                {expanded === r.id ? (
                  <tr><td colSpan={5} style={{ padding: "8px 12px", background: "#F7F6F3", font: "400 11.5px monospace", whiteSpace: "pre-wrap" }}>
                    {r.old_value ? `old: ${JSON.stringify(r.old_value)}\n` : ""}{r.new_value ? `new: ${JSON.stringify(r.new_value)}` : ""}
                  </td></tr>
                ) : null}
              </Fragment>
            ))}
            {filtered.length === 0 ? <tr><td colSpan={5} style={{ padding: 16, color: "#635B55", textAlign: "center" }}>No entries match.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </main>
  );
}

const inputStyle: React.CSSProperties = { height: 36, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, fontSize: 13 };
const thStyle: React.CSSProperties = { padding: "10px 12px", font: "600 11.5px Inter", color: "#635B55", textTransform: "uppercase" };
const tdStyle: React.CSSProperties = { padding: "10px 12px", verticalAlign: "top" };
const linkBtn: React.CSSProperties = { background: "none", border: "none", padding: 0, font: "600 12px Inter", color: "#836536", textDecoration: "underline", cursor: "pointer" };
