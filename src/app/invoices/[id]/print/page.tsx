// Printable view (PRD §13 "pdf_strategy: json_snapshot_render_on_demand" — no PDF engine exists
// in this app, so the browser's own Print → Save as PDF is the delivery mechanism; this page
// renders the frozen document snapshot into the Rule 46 content list verbatim. Only an ISSUED
// document prints — a draft has no number and isn't a legal document yet.
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { formatINR } from "@/lib/money";
import { amountInWords } from "@/lib/invoice";
import { fmtDateIST } from "@/lib/booking-ui";
import { PrintButton } from "./print-button";

const DOC_TYPE_LABEL: Record<string, string> = {
  proforma: "Advance Invoice (Proforma)", receipt_voucher: "Advance Receipt", tax_invoice: "Tax Invoice",
  credit_note: "Credit Note", refund_voucher: "Refund Voucher",
};
const LINE_LABEL: Record<string, string> = {
  package_charge_paise: "Studio hire — package charge", addons_total_paise: "Add-ons",
  discount_paise: "Discount", overtime_paise: "Overtime", full_estimate_total_paise: "Full estimate (reference)",
  less_advance_paise: "Less: advance invoice", amount_received_paise: "Amount received",
};

export default async function InvoicePrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const documentId = Number(id);
  if (!Number.isFinite(documentId)) notFound();

  const supabase = await supabaseServer();
  const { data: doc } = await supabase
    .from("documents")
    .select(`id, doc_type, status, doc_number, fy, booking_id, client_snapshot, lines, taxable_paise, gst,
      total_paise, round_off_paise, issued_at, bookings(booking_no, starts_at, ends_at, shoot_type)`)
    .eq("id", documentId)
    .maybeSingle();
  if (!doc || doc.status !== "issued") notFound();

  const { data: identityRow } = await supabase.from("settings").select("value").eq("key", "studio_identity").maybeSingle();
  const { data: taxRow } = await supabase.from("settings").select("value").eq("key", "tax").maybeSingle();
  const identity = (identityRow?.value as Record<string, string>) ?? {};
  const tax = (taxRow?.value as Record<string, unknown>) ?? {};

  const client = doc.client_snapshot as { contact_name: string; company_name: string | null; gstin: string | null; address: string | null };
  const booking = doc.bookings as unknown as { booking_no: string; starts_at: string; ends_at: string; shoot_type: string };
  const gst = doc.gst as { mode: string; cgst: number; sgst: number; igst: number; total: number };
  const lines = doc.lines as Record<string, unknown>;
  const gstRate = doc.taxable_paise > 0 ? Math.round((gst.total / doc.taxable_paise) * 100) : Number(tax.gst_percent ?? 18);

  const lineEntries = Object.entries(lines).filter(([k]) => k in LINE_LABEL);

  return (
    <main style={{ maxWidth: 780, margin: "0 auto", padding: 32, fontFamily: "Georgia, 'Times New Roman', serif", color: "#111", background: "#fff" }}>
      <style>{`@media print { .no-print { display: none !important; } body { background: #fff; } }`}</style>
      <PrintButton />

      <header style={{ display: "flex", justifyContent: "space-between", borderBottom: "2px solid #111", paddingBottom: 14, marginBottom: 18 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22 }}>{identity.legal_name ?? "[STUDIO LEGAL NAME]"}</h1>
          <p style={{ margin: "4px 0 0", fontSize: 12, lineHeight: 1.5 }}>
            {identity.address ?? "[ADDRESS]"}<br />
            GSTIN: {identity.gstin ?? "[STUDIO GSTIN]"} · PAN: {identity.pan ?? "[STUDIO PAN]"}
          </p>
        </div>
        <div style={{ textAlign: "right" }}>
          <h2 style={{ margin: 0, fontSize: 16, textTransform: "uppercase" }}>{DOC_TYPE_LABEL[doc.doc_type] ?? doc.doc_type}</h2>
          <p style={{ margin: "4px 0 0", fontSize: 12 }}>
            No: <strong>{doc.doc_number}</strong><br />
            Date: {doc.issued_at ? fmtDateIST(doc.issued_at) : "—"}<br />
            FY: {doc.fy}
          </p>
        </div>
      </header>

      <section style={{ display: "flex", justifyContent: "space-between", marginBottom: 18, fontSize: 13 }}>
        <div>
          <strong>Billed to</strong><br />
          {client.company_name ?? client.contact_name}<br />
          {client.company_name ? <>{client.contact_name}<br /></> : null}
          {client.address ? <>{client.address}<br /></> : null}
          {client.gstin ? `GSTIN: ${client.gstin}` : "Unregistered"}
        </div>
        <div style={{ textAlign: "right" }}>
          Booking: <strong>{booking.booking_no}</strong><br />
          Shoot date: {fmtDateIST(booking.starts_at)}<br />
          SAC: {String(tax.sac_code ?? "998387")}<br />
          Reverse charge: No
        </div>
      </section>

      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, marginBottom: 14 }}>
        <thead>
          <tr style={{ borderBottom: "1px solid #111", borderTop: "1px solid #111" }}>
            <th style={{ textAlign: "left", padding: "6px 4px" }}>Description</th>
            <th style={{ textAlign: "right", padding: "6px 4px" }}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {lineEntries.map(([k, v]) => (
            <tr key={k}>
              <td style={{ padding: "4px 4px" }}>{LINE_LABEL[k]}</td>
              <td style={{ padding: "4px 4px", textAlign: "right" }}>{typeof v === "number" ? (k === "discount_paise" || k === "less_advance_paise" ? `− ${formatINR(v)}` : formatINR(v)) : String(v)}</td>
            </tr>
          ))}
          <tr style={{ borderTop: "1px solid #111" }}>
            <td style={{ padding: "6px 4px", fontWeight: 700 }}>Taxable value</td>
            <td style={{ padding: "6px 4px", textAlign: "right", fontWeight: 700 }}>{formatINR(doc.taxable_paise)}</td>
          </tr>
          {gst.mode === "intra" ? (
            <>
              <tr><td style={{ padding: "4px 4px" }}>CGST @ {(gstRate / 2).toFixed(1)}%</td><td style={{ padding: "4px 4px", textAlign: "right" }}>{formatINR(gst.cgst)}</td></tr>
              <tr><td style={{ padding: "4px 4px" }}>SGST @ {(gstRate / 2).toFixed(1)}%</td><td style={{ padding: "4px 4px", textAlign: "right" }}>{formatINR(gst.sgst)}</td></tr>
            </>
          ) : (
            <tr><td style={{ padding: "4px 4px" }}>IGST @ {gstRate}%</td><td style={{ padding: "4px 4px", textAlign: "right" }}>{formatINR(gst.igst)}</td></tr>
          )}
          {doc.round_off_paise !== 0 ? (
            <tr><td style={{ padding: "4px 4px" }}>Round off</td><td style={{ padding: "4px 4px", textAlign: "right" }}>{formatINR(doc.round_off_paise)}</td></tr>
          ) : null}
          <tr style={{ borderTop: "2px solid #111" }}>
            <td style={{ padding: "8px 4px", fontWeight: 700, fontSize: 15 }}>Total</td>
            <td style={{ padding: "8px 4px", textAlign: "right", fontWeight: 700, fontSize: 15 }}>{formatINR(doc.total_paise)}</td>
          </tr>
        </tbody>
      </table>

      <p style={{ fontSize: 12, fontStyle: "italic", marginBottom: 18 }}>Amount in words: {amountInWords(doc.total_paise)}</p>

      <section style={{ fontSize: 12, display: "flex", justifyContent: "space-between", marginBottom: 24 }}>
        <div>
          Place of supply: {client.gstin?.slice(0, 2) ?? identity.state_code ?? "27"}<br />
          Payment terms: {String(tax.payment_terms ?? "due_on_receipt").replace(/_/g, " ")}
        </div>
        <div style={{ textAlign: "right" }}>
          Bank: {identity.bank_account ?? "[ACCOUNT NO.]"} · IFSC {identity.ifsc ?? "[IFSC]"}
        </div>
      </section>

      <div style={{ border: "1px dashed #999", padding: 10, fontSize: 10, color: "#999", marginBottom: 24, textAlign: "center" }}>
        Reserved for IRN / QR code (e-invoicing, when applicable)
      </div>

      <footer style={{ display: "flex", justifyContent: "space-between", fontSize: 12, paddingTop: 30 }}>
        <span>Original for Recipient</span>
        <span>Authorised signatory: {identity.signatory ?? "[NAME]"}</span>
      </footer>
    </main>
  );
}
