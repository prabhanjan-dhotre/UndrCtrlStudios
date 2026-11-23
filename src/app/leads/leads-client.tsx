"use client";
// S-Leads list (LD-08): board view by status (default) or a flat filterable list — toggle kept
// local, not persisted, since neither the PRD nor the answers asked for a saved preference.
import { useState } from "react";
import Link from "next/link";
import { fmtDateIST } from "@/lib/booking-ui";

type LeadRow = {
  id: number; name: string; company: string | null; phone: string | null; email: string | null;
  source: string; status: string; next_follow_up_at: string | null; assignedName: string | null; created_at: string;
};

const STATUS_LABEL: Record<string, string> = {
  new: "New", contacted: "Contacted", pdf_sent: "PDF Sent", converted: "Converted", lost: "Lost",
};
const STATUS_COLOR: Record<string, { bg: string; ink: string }> = {
  new: { bg: "#EFEDE8", ink: "#635B55" },
  contacted: { bg: "#D3E4FA", ink: "#144A8F" },
  pdf_sent: { bg: "#F7E3C9", ink: "#8A4B12" },
  converted: { bg: "#D6ECDF", ink: "#1B5E3B" },
  lost: { bg: "#F3D9D5", ink: "#8A2A20" },
};
const BOARD_COLUMNS = ["new", "contacted", "pdf_sent", "converted", "lost"];

export function LeadsClient({ initialLeads, canCreate }: { initialLeads: LeadRow[]; canCreate: boolean }) {
  const [view, setView] = useState<"board" | "list">("board");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const filtered = initialLeads.filter((l) => {
    const q = query.trim().toLowerCase();
    const matchesQuery = !q || [l.name, l.company, l.phone, l.email].some((v) => v?.toLowerCase().includes(q));
    const matchesStatus = statusFilter === "all" || l.status === statusFilter;
    return matchesQuery && matchesStatus;
  });

  return (
    <main style={{ padding: 16, maxWidth: 1100, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/home" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Home</Link>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "10px 0 16px", flexWrap: "wrap", gap: 10 }}>
        <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: 0 }}>Leads</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => setView(view === "board" ? "list" : "board")} style={btnSecondary}>
            {view === "board" ? "List view" : "Board view"}
          </button>
          {canCreate ? <Link href="/leads/new" style={btnPrimary as React.CSSProperties}>New lead</Link> : null}
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, phone or email"
          style={{ flex: 1, minWidth: 220, height: 38, padding: "0 12px", border: "1px solid #756A63", borderRadius: 6, fontSize: 14 }} />
        {view === "list" ? (
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ height: 38, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, fontSize: 14 }}>
            <option value="all">All statuses</option>
            {BOARD_COLUMNS.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        ) : null}
      </div>

      {view === "board" ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 10, alignItems: "start" }}>
          {BOARD_COLUMNS.map((status) => {
            const items = filtered.filter((l) => l.status === status);
            return (
              <div key={status} style={{ background: "#F7F6F3", border: "1px solid #DDD9D0", borderRadius: 10, padding: 10, minHeight: 80 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                  <span style={{ font: "600 12px Inter", color: STATUS_COLOR[status].ink }}>{STATUS_LABEL[status]}</span>
                  <span style={{ font: "500 11px Inter", color: "#635B55" }}>{items.length}</span>
                </div>
                <div style={{ display: "grid", gap: 8 }}>
                  {items.map((l) => <LeadCard key={l.id} lead={l} />)}
                  {items.length === 0 ? <p style={{ font: "400 11.5px Inter", color: "#8A8378", margin: 0 }}>—</p> : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div style={{ border: "1px solid #DDD9D0", borderRadius: 10, overflow: "hidden", background: "#FFFFFF" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead><tr style={{ background: "#EFEDE8", textAlign: "left" }}>
              {["Lead", "Contact", "Source", "Status", "Follow-up", "Assigned"].map((h) => <th key={h} style={thStyle}>{h}</th>)}
            </tr></thead>
            <tbody>
              {filtered.map((l) => {
                const c = STATUS_COLOR[l.status] ?? STATUS_COLOR.new;
                const overdue = l.next_follow_up_at && new Date(l.next_follow_up_at) < new Date() && l.status !== "converted" && l.status !== "lost";
                return (
                  <tr key={l.id} style={{ borderTop: "1px solid #DDD9D0" }}>
                    <td style={tdStyle}><Link href={`/leads/${l.id}`} style={{ color: "#2A2120", fontWeight: 600, textDecoration: "none" }}>{l.name}</Link>{l.company ? <div style={{ color: "#635B55", fontSize: 11.5 }}>{l.company}</div> : null}</td>
                    <td style={tdStyle}>{l.phone ?? l.email ?? "—"}</td>
                    <td style={tdStyle}>{l.source}</td>
                    <td style={tdStyle}><span style={{ display: "inline-flex", alignItems: "center", height: 20, padding: "0 8px", borderRadius: 999, background: c.bg, color: c.ink, font: "600 11px Inter" }}>{STATUS_LABEL[l.status]}</span></td>
                    <td style={{ ...tdStyle, color: overdue ? "#8A2A20" : "#2A2120", fontWeight: overdue ? 600 : 400 }}>{l.next_follow_up_at ? fmtDateIST(l.next_follow_up_at) : "—"}{overdue ? " (overdue)" : ""}</td>
                    <td style={tdStyle}>{l.assignedName ?? "—"}</td>
                  </tr>
                );
              })}
              {filtered.length === 0 ? <tr><td colSpan={6} style={{ padding: 16, color: "#635B55", textAlign: "center" }}>No leads match that search.</td></tr> : null}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

function LeadCard({ lead }: { lead: LeadRow }) {
  const overdue = lead.next_follow_up_at && new Date(lead.next_follow_up_at) < new Date() && lead.status !== "converted" && lead.status !== "lost";
  return (
    <Link href={`/leads/${lead.id}`} style={{ display: "block", padding: 10, border: "1px solid #DDD9D0", borderRadius: 8, background: "#fff", textDecoration: "none", color: "inherit" }}>
      <div style={{ font: "600 12.5px Inter", color: "#2A2120" }}>{lead.name}</div>
      {lead.company ? <div style={{ font: "400 11px Inter", color: "#635B55" }}>{lead.company}</div> : null}
      <div style={{ font: "400 11px Inter", color: "#635B55", marginTop: 4 }}>{lead.source}</div>
      {lead.next_follow_up_at ? (
        <div style={{ font: "600 11px Inter", color: overdue ? "#8A2A20" : "#836536", marginTop: 4 }}>
          Follow up {fmtDateIST(lead.next_follow_up_at)}{overdue ? " — overdue" : ""}
        </div>
      ) : null}
    </Link>
  );
}

const thStyle: React.CSSProperties = { padding: "10px 12px", font: "600 11.5px Inter", color: "#635B55", textTransform: "uppercase" };
const tdStyle: React.CSSProperties = { padding: "10px 12px", verticalAlign: "top" };
const btnPrimary: React.CSSProperties = { height: 36, padding: "0 16px", display: "inline-flex", alignItems: "center", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 13px Inter", cursor: "pointer", textDecoration: "none" };
const btnSecondary: React.CSSProperties = { height: 36, padding: "0 14px", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 12.5px Inter", cursor: "pointer" };
