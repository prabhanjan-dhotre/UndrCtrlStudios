"use client";
// Global payments list (PRD §14). Cheques awaiting deposit/clearance surface first since those
// are the ones that actually need someone to act on them.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { setChequeStatus, reversePayment } from "./actions";
import { formatINR } from "@/lib/money";
import { fmtDateIST } from "@/lib/booking-ui";

const MODE_LABEL: Record<string, string> = { cash: "Cash", upi: "UPI", bank_transfer: "Bank transfer", card: "Card", cheque: "Cheque" };
const STATUS_LABEL: Record<string, string> = { received: "Received", deposited: "Deposited", cleared: "Cleared", bounced: "Bounced", reversed: "Reversed" };
const STATUS_COLOR: Record<string, { bg: string; ink: string }> = {
  received: { bg: "#F7E3C9", ink: "#8A4B12" }, deposited: { bg: "#D3E4FA", ink: "#144A8F" },
  cleared: { bg: "#D6ECDF", ink: "#1B5E3B" }, bounced: { bg: "#F3D9D5", ink: "#8A2A20" }, reversed: { bg: "#EFEDE8", ink: "#635B55" },
};
const DOC_TYPE_LABEL: Record<string, string> = { proforma: "Advance Invoice", tax_invoice: "Final Tax Invoice" };

type PaymentRow = {
  id: number; amount_paise: number; tds_paise: number; payment_date: string; mode: string; reference: string | null;
  status: string; reversed_reason: string | null; cash_limit_overridden: boolean; document_id: number; booking_id: number;
  bookingNo: string | null; docType: string | null; docNumber: string | null; clientLabel: string;
};

export function PaymentsClient({ initialPayments, canManage }: { initialPayments: PaymentRow[]; canManage: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");

  const pendingCheques = initialPayments.filter((p) => p.mode === "cheque" && (p.status === "received" || p.status === "deposited"));
  const filtered = initialPayments.filter((p) => statusFilter === "all" || p.status === statusFilter);

  function run(action: () => Promise<{ error?: string; ok?: boolean }>) {
    setMsg(null);
    startTransition(async () => {
      const r = await action();
      if (r.error) setMsg(r.error);
      else router.refresh();
    });
  }

  return (
    <main style={{ padding: 16, maxWidth: 1000, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/home" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Home</Link>
      <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: "10px 0 16px" }}>Payments</h1>
      {msg ? <p role="alert" style={{ font: "500 12.5px Inter", color: "#8A2A20", marginBottom: 10 }}>{msg}</p> : null}

      {pendingCheques.length > 0 ? (
        <section style={{ border: "1px solid #F7E3C9", borderRadius: 10, padding: 16, background: "#FEFAF0", marginBottom: 16 }}>
          <h2 style={{ font: "600 13px Inter", color: "#8A4B12", textTransform: "uppercase", letterSpacing: "0.03em", margin: "0 0 10px" }}>
            Cheques awaiting clearance ({pendingCheques.length})
          </h2>
          <div style={{ display: "grid", gap: 6 }}>
            {pendingCheques.map((p) => (
              <div key={p.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, padding: "8px 10px", border: "1px solid #F7E3C9", borderRadius: 8, background: "#fff", font: "400 13px Inter" }}>
                <span style={{ minWidth: 90 }}>{fmtDateIST(p.payment_date)}</span>
                <span style={{ flex: 1 }}>{p.clientLabel} — {p.reference ?? "no reference"}</span>
                <span style={{ fontWeight: 600 }}>{formatINR(p.amount_paise)}</span>
                <span style={{ display: "inline-flex", alignItems: "center", height: 20, padding: "0 8px", borderRadius: 999, background: STATUS_COLOR[p.status].bg, color: STATUS_COLOR[p.status].ink, font: "600 11px Inter" }}>{STATUS_LABEL[p.status]}</span>
                {canManage ? (
                  <>
                    {p.status === "received" ? <button disabled={pending} onClick={() => run(() => setChequeStatus(p.id, "deposited"))} style={btnSecondary}>Mark deposited</button> : null}
                    <button disabled={pending} onClick={() => run(() => setChequeStatus(p.id, "cleared"))} style={btnSecondary}>Mark cleared</button>
                    <button disabled={pending} onClick={() => run(() => setChequeStatus(p.id, "bounced"))} style={{ ...btnSecondary, borderColor: "#8A2A20", color: "#8A2A20" }}>Bounced</button>
                  </>
                ) : null}
                <Link href={`/invoices/${p.document_id}`} style={{ font: "600 11.5px Inter", color: "#836536" }}>View invoice →</Link>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <div style={{ marginBottom: 14 }}>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ height: 36, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, fontSize: 13 }}>
          <option value="all">All statuses</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      <div style={{ border: "1px solid #DDD9D0", borderRadius: 10, overflow: "hidden", background: "#FFFFFF" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead><tr style={{ background: "#EFEDE8", textAlign: "left" }}>
            {["Date", "Client", "Against", "Mode", "Amount", "Status", ""].map((h) => <th key={h} style={thStyle}>{h}</th>)}
          </tr></thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.id} style={{ borderTop: "1px solid #DDD9D0" }}>
                <td style={tdStyle}>{fmtDateIST(p.payment_date)}</td>
                <td style={tdStyle}>{p.clientLabel}</td>
                <td style={tdStyle}>{p.docNumber ? <code>{p.docNumber}</code> : (p.docType ? DOC_TYPE_LABEL[p.docType] : "—")}</td>
                <td style={tdStyle}>{MODE_LABEL[p.mode] ?? p.mode}{p.reference ? ` — ${p.reference}` : ""}</td>
                <td style={{ ...tdStyle, fontWeight: 600 }}>{formatINR(p.amount_paise)}{p.tds_paise > 0 ? ` + ${formatINR(p.tds_paise)} TDS` : ""}</td>
                <td style={tdStyle}><span style={{ display: "inline-flex", alignItems: "center", height: 20, padding: "0 8px", borderRadius: 999, background: STATUS_COLOR[p.status]?.bg, color: STATUS_COLOR[p.status]?.ink, font: "600 11px Inter" }}>{STATUS_LABEL[p.status] ?? p.status}</span></td>
                <td style={tdStyle}>
                  <Link href={`/invoices/${p.document_id}`} style={{ font: "600 11.5px Inter", color: "#836536" }}>Invoice →</Link>
                  {canManage && p.status !== "reversed" && p.status !== "bounced" ? (
                    <ReverseInline pending={pending} onReverse={(reason) => run(() => reversePayment(p.id, reason))} />
                  ) : null}
                </td>
              </tr>
            ))}
            {filtered.length === 0 ? <tr><td colSpan={7} style={{ padding: 16, color: "#635B55", textAlign: "center" }}>No payments match.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </main>
  );
}

function ReverseInline({ pending, onReverse }: { pending: boolean; onReverse: (reason: string) => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  if (!open) return <button disabled={pending} onClick={() => setOpen(true)} style={{ ...linkBtn, marginLeft: 8 }}>Reverse</button>;
  return (
    <span style={{ display: "inline-flex", gap: 6, marginLeft: 8, alignItems: "center" }}>
      <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason" style={{ height: 28, padding: "0 6px", border: "1px solid #756A63", borderRadius: 6, fontSize: 12, width: 120 }} />
      <button disabled={pending || !reason.trim()} onClick={() => onReverse(reason)} style={{ ...linkBtn, color: "#8A2A20" }}>Confirm</button>
    </span>
  );
}

const thStyle: React.CSSProperties = { padding: "10px 12px", font: "600 11.5px Inter", color: "#635B55", textTransform: "uppercase" };
const tdStyle: React.CSSProperties = { padding: "10px 12px", verticalAlign: "top" };
const btnSecondary: React.CSSProperties = { height: 28, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 11.5px Inter", cursor: "pointer" };
const linkBtn: React.CSSProperties = { background: "none", border: "none", padding: 0, font: "600 12px Inter", color: "#836536", textDecoration: "underline", cursor: "pointer" };
