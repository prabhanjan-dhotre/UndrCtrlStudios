"use client";
import { useState } from "react";
import Link from "next/link";
import { fmtDateIST } from "@/lib/booking-ui";

const STATUS_COLOR: Record<string, { bg: string; ink: string }> = {
  draft: { bg: "#EFEDE8", ink: "#635B55" }, sent: { bg: "#D3E4FA", ink: "#144A8F" },
  signed: { bg: "#D6ECDF", ink: "#1B5E3B" }, waived: { bg: "#F7E3C9", ink: "#8A4B12" }, void: { bg: "#F3D9D5", ink: "#8A2A20" },
};

type ContractRow = { id: number; contract_no: string; status: string; booking_id: number; bookingNo: string | null; startsAt: string | null; clientLabel: string };

export function ContractsClient({ initialContracts }: { initialContracts: ContractRow[] }) {
  const [statusFilter, setStatusFilter] = useState("all");

  const unsigned24h = initialContracts.filter((c) => {
    if (c.status === "signed" || c.status === "waived" || c.status === "void" || !c.startsAt) return false;
    const hoursOut = (new Date(c.startsAt).getTime() - Date.now()) / 3_600_000;
    return hoursOut <= 24;
  });

  const filtered = initialContracts.filter((c) => statusFilter === "all" || c.status === statusFilter);

  return (
    <main style={{ padding: 16, maxWidth: 1000, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/home" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Home</Link>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "10px 0 16px" }}>
        <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: 0 }}>Contracts</h1>
        <Link href="/contracts/templates" style={{ font: "600 12.5px Inter", color: "#836536" }}>Manage templates →</Link>
      </div>

      {unsigned24h.length > 0 ? (
        <section style={{ border: "1px solid #F3D9D5", borderRadius: 10, padding: 16, background: "#FCF3F2", marginBottom: 16 }}>
          <h2 style={{ font: "600 13px Inter", color: "#8A2A20", textTransform: "uppercase", letterSpacing: "0.03em", margin: "0 0 10px" }}>
            Unsigned, shoot within 24h ({unsigned24h.length})
          </h2>
          <div style={{ display: "grid", gap: 6 }}>
            {unsigned24h.map((c) => (
              <Link key={c.id} href={`/contracts/${c.id}`} style={{ display: "flex", gap: 10, alignItems: "center", padding: "8px 10px", border: "1px solid #F3D9D5", borderRadius: 8, textDecoration: "none", color: "inherit", background: "#fff", font: "400 13px Inter" }}>
                <code>{c.contract_no}</code><span style={{ flex: 1 }}>{c.clientLabel}</span>
                <span style={{ color: "#8A2A20", fontWeight: 600 }}>{c.startsAt ? fmtDateIST(c.startsAt) : ""}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ height: 36, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, fontSize: 13, marginBottom: 14 }}>
        <option value="all">All statuses</option>
        {["draft", "sent", "signed", "waived", "void"].map((s) => <option key={s} value={s}>{s}</option>)}
      </select>

      <div style={{ border: "1px solid #DDD9D0", borderRadius: 10, overflow: "hidden", background: "#FFFFFF" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead><tr style={{ background: "#EFEDE8", textAlign: "left" }}>{["No.", "Booking", "Client", "Shoot date", "Status"].map((h) => <th key={h} style={thStyle}>{h}</th>)}</tr></thead>
          <tbody>
            {filtered.map((c) => (
              <tr key={c.id} style={{ borderTop: "1px solid #DDD9D0" }}>
                <td style={tdStyle}><Link href={`/contracts/${c.id}`} style={{ color: "#2A2120", fontWeight: 600, textDecoration: "none" }}><code>{c.contract_no}</code></Link></td>
                <td style={tdStyle}><Link href={`/bookings/${c.booking_id}`} style={{ color: "#836536" }}>{c.bookingNo}</Link></td>
                <td style={tdStyle}>{c.clientLabel}</td>
                <td style={tdStyle}>{c.startsAt ? fmtDateIST(c.startsAt) : "—"}</td>
                <td style={tdStyle}><span style={{ display: "inline-flex", alignItems: "center", height: 20, padding: "0 8px", borderRadius: 999, background: STATUS_COLOR[c.status]?.bg, color: STATUS_COLOR[c.status]?.ink, font: "600 11px Inter" }}>{c.status}</span></td>
              </tr>
            ))}
            {filtered.length === 0 ? <tr><td colSpan={5} style={{ padding: 16, color: "#635B55", textAlign: "center" }}>No contracts match.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </main>
  );
}

const thStyle: React.CSSProperties = { padding: "10px 12px", font: "600 11.5px Inter", color: "#635B55", textTransform: "uppercase" };
const tdStyle: React.CSSProperties = { padding: "10px 12px", verticalAlign: "top" };
