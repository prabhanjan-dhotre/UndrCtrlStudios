"use client";
// Invoices list: outstanding (balance still due, from real recorded payments) first, then
// every document.
import { useState } from "react";
import Link from "next/link";
import { formatINR } from "@/lib/money";
import { ageingBucket, daysSince } from "@/lib/ageing";

const DOC_TYPE_LABEL: Record<string, string> = {
  proforma: "Advance Invoice", receipt_voucher: "Advance Receipt", tax_invoice: "Final Tax Invoice",
  credit_note: "Credit Note", refund_voucher: "Refund Voucher",
};
const STATUS_COLOR: Record<string, { bg: string; ink: string }> = {
  draft: { bg: "#EFEDE8", ink: "#635B55" },
  issued: { bg: "#D6ECDF", ink: "#1B5E3B" },
  cancelled: { bg: "#F3D9D5", ink: "#8A2A20" },
};

type DocRow = {
  id: number; doc_type: string; status: string; doc_number: string | null; total_paise: number;
  issued_at: string | null; created_at: string; booking_id: number; bookingNo: string | null; clientLabel: string;
  settledPaise: number;
};

export function InvoicesClient({ initialDocuments }: { initialDocuments: DocRow[] }) {
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const outstanding = initialDocuments
    .filter((d) => d.status === "issued" && (d.doc_type === "tax_invoice" || d.doc_type === "proforma") && d.settledPaise < d.total_paise)
    .sort((a, b) => new Date(a.issued_at!).getTime() - new Date(b.issued_at!).getTime());

  const filtered = initialDocuments.filter((d) =>
    (typeFilter === "all" || d.doc_type === typeFilter) && (statusFilter === "all" || d.status === statusFilter));

  return (
    <main style={{ padding: 16, maxWidth: 1000, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/home" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Home</Link>
      <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: "10px 0 16px" }}>Invoices</h1>

      {outstanding.length > 0 ? (
        <section style={{ border: "1px solid #F7E3C9", borderRadius: 10, padding: 16, background: "#FEFAF0", marginBottom: 16 }}>
          <h2 style={{ font: "600 13px Inter", color: "#8A4B12", textTransform: "uppercase", letterSpacing: "0.03em", margin: "0 0 10px" }}>
            Outstanding ({outstanding.length})
          </h2>
          <div style={{ display: "grid", gap: 6 }}>
            {outstanding.map((d) => {
              const ageDays = daysSince(d.issued_at!);
              const balance = d.total_paise - d.settledPaise;
              return (
                <Link key={d.id} href={`/invoices/${d.id}`} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", border: "1px solid #F7E3C9", borderRadius: 8, textDecoration: "none", color: "inherit", background: "#fff" }}>
                  <code style={{ minWidth: 110 }}>{d.doc_number}</code>
                  <span style={{ font: "500 12.5px Inter", flex: 1 }}>{d.clientLabel}</span>
                  <span style={{ font: "400 11.5px Inter", color: "#635B55" }}>{ageDays} day{ageDays === 1 ? "" : "s"} old ({ageingBucket(ageDays)})</span>
                  <span style={{ fontWeight: 600, minWidth: 90, textAlign: "right" }}>{formatINR(balance)}</span>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} style={inputStyle}>
          <option value="all">All types</option>
          {Object.entries(DOC_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={inputStyle}>
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="issued">Issued</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div style={{ border: "1px solid #DDD9D0", borderRadius: 10, overflow: "hidden", background: "#FFFFFF" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead><tr style={{ background: "#EFEDE8", textAlign: "left" }}>
            {["Type", "Number", "Booking", "Client", "Status", "Total"].map((h) => <th key={h} style={thStyle}>{h}</th>)}
          </tr></thead>
          <tbody>
            {filtered.map((d) => {
              const c = STATUS_COLOR[d.status] ?? STATUS_COLOR.draft;
              return (
                <tr key={d.id} style={{ borderTop: "1px solid #DDD9D0" }}>
                  <td style={tdStyle}><Link href={`/invoices/${d.id}`} style={{ color: "#2A2120", fontWeight: 600, textDecoration: "none" }}>{DOC_TYPE_LABEL[d.doc_type] ?? d.doc_type}</Link></td>
                  <td style={tdStyle}>{d.doc_number ? <code>{d.doc_number}</code> : "—"}</td>
                  <td style={tdStyle}>{d.bookingNo ? <Link href={`/bookings/${d.booking_id}`} style={{ color: "#836536" }}>{d.bookingNo}</Link> : "—"}</td>
                  <td style={tdStyle}>{d.clientLabel}</td>
                  <td style={tdStyle}><span style={{ display: "inline-flex", alignItems: "center", height: 20, padding: "0 8px", borderRadius: 999, background: c.bg, color: c.ink, font: "600 11px Inter" }}>{d.status}</span></td>
                  <td style={{ ...tdStyle, textAlign: "right", fontWeight: 600 }}>{formatINR(d.total_paise)}</td>
                </tr>
              );
            })}
            {filtered.length === 0 ? <tr><td colSpan={6} style={{ padding: 16, color: "#635B55", textAlign: "center" }}>No documents match.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </main>
  );
}

const inputStyle: React.CSSProperties = { height: 36, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, fontSize: 13 };
const thStyle: React.CSSProperties = { padding: "10px 12px", font: "600 11.5px Inter", color: "#635B55", textTransform: "uppercase" };
const tdStyle: React.CSSProperties = { padding: "10px 12px", verticalAlign: "top" };
