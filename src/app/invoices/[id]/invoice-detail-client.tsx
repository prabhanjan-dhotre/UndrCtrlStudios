"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  approveDocument, markDocumentSent, cancelDraft, updateFinalInvoiceDraft,
  createCreditNote, createRefundVoucher, createAdvanceReceipt,
} from "../actions";
import { recordPayment, setChequeStatus, reversePayment, type PaymentFormState } from "@/app/payments/actions";
import { formatINR } from "@/lib/money";
import { fmtDateIST, SHOOT_TYPE_LABEL } from "@/lib/booking-ui";

const MODE_LABEL: Record<string, string> = { cash: "Cash", upi: "UPI", bank_transfer: "Bank transfer", card: "Card", cheque: "Cheque" };
const PAYMENT_STATUS_LABEL: Record<string, string> = { received: "Received", deposited: "Deposited", cleared: "Cleared", bounced: "Bounced", reversed: "Reversed" };

const DOC_TYPE_LABEL: Record<string, string> = {
  proforma: "Advance Invoice", receipt_voucher: "Advance Receipt", tax_invoice: "Final Tax Invoice",
  credit_note: "Credit Note", refund_voucher: "Refund Voucher",
};
const LINE_LABEL: Record<string, string> = {
  package_charge_paise: "Package charge", addons_total_paise: "Add-ons", discount_paise: "Discount",
  overtime_paise: "Overtime", gross_total_paise: "Gross total", less_advance_paise: "Less advance",
  balance_due_paise: "Balance due", full_estimate_taxable_paise: "Full estimate (taxable)",
  full_estimate_total_paise: "Full estimate (total)", amount_received_paise: "Amount received",
};

type Doc = {
  id: number; doc_type: string; status: string; doc_number: string | null; fy: string | null; booking_id: number;
  client_snapshot: { contact_name: string; company_name: string | null; gstin: string | null; address: string | null };
  supersedes_document_id: number | null; lines: Record<string, unknown>; taxable_paise: number;
  gst: { mode: string; cgst: number; sgst: number; igst: number; total: number }; total_paise: number;
  round_off_paise: number; line_edits: { field: string; old: number; new: number; reason: string; at: string }[];
  notes: string | null; issued_at: string | null; sent_at: string | null; sent_channel: string | null;
  cancelled_reason: string | null; created_at: string;
};
type Booking = { booking_no: string; starts_at: string; ends_at: string; shoot_type: string };
type RelatedDoc = { id: number; doc_type: string; status: string; doc_number: string | null };
type PaymentRow = {
  id: number; amount_paise: number; tds_paise: number; payment_date: string; mode: string;
  reference: string | null; status: string; reversed_reason: string | null; cash_limit_overridden: boolean;
};

export function InvoiceDetailClient({
  doc, booking, isSuperAdmin, canUpdate, canCreate, placeholdersBlockBilling, related,
  payments, canRecordPayment, canManagePayment,
}: {
  doc: Doc; booking: Booking; isSuperAdmin: boolean; canUpdate: boolean; canCreate: boolean;
  placeholdersBlockBilling: boolean; related: RelatedDoc[];
  payments: PaymentRow[]; canRecordPayment: boolean; canManagePayment: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [showEdit, setShowEdit] = useState(false);
  const [showAgainst, setShowAgainst] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);

  function run(action: () => Promise<{ error?: string; ok?: boolean }>) {
    setMsg(null);
    startTransition(async () => {
      const r = await action();
      if (r.error) setMsg({ text: r.error, ok: false });
      else { setShowEdit(false); setShowAgainst(false); setShowReceipt(false); setShowPaymentForm(false); router.refresh(); }
    });
  }

  const lineEntries = Object.entries(doc.lines).filter(([k]) => k in LINE_LABEL && k !== "balance_due_paise" && k !== "gross_total_paise");
  const settledPaise = payments.filter((p) => p.status === "cleared").reduce((s, p) => s + p.amount_paise + p.tds_paise, 0);
  const canTakePayment = doc.status === "issued" && (doc.doc_type === "proforma" || doc.doc_type === "tax_invoice");

  return (
    <main style={{ padding: 16, maxWidth: 720, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/invoices" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Invoices</Link>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "10px 0 16px", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: 0 }}>{DOC_TYPE_LABEL[doc.doc_type] ?? doc.doc_type}</h1>
          <p style={{ font: "400 13px Inter", color: "#635B55", margin: "2px 0 0" }}>
            {doc.doc_number ? <code>{doc.doc_number}</code> : "Draft — no number yet"} · Booking <Link href={`/bookings/${doc.booking_id}`} style={{ color: "#836536" }}>{booking.booking_no}</Link>
          </p>
        </div>
        <StatusBadge status={doc.status} />
      </div>

      {msg ? <p role={msg.ok ? undefined : "alert"} style={{ font: "500 12.5px Inter", color: msg.ok ? "#1B5E3B" : "#8A2A20", marginBottom: 10 }}>{msg.text}</p> : null}
      {doc.status === "cancelled" ? <Banner tone="danger">Discarded — {doc.cancelled_reason}</Banner> : null}
      {doc.status === "draft" && placeholdersBlockBilling ? (
        <Banner tone="warn">Studio identity in Settings still has placeholder values — Approve &amp; Issue is blocked until the founders fill those in.</Banner>
      ) : null}

      <Section title="Client">
        <div style={{ font: "500 13px Inter" }}>{doc.client_snapshot.company_name ?? doc.client_snapshot.contact_name}</div>
        <div style={{ font: "400 12.5px Inter", color: "#635B55" }}>{doc.client_snapshot.gstin ?? "No GSTIN on file"}</div>
      </Section>

      <Section title="Shoot">
        <div style={{ font: "400 13px Inter", color: "#2A2120" }}>{fmtDateIST(booking.starts_at)} · {SHOOT_TYPE_LABEL[booking.shoot_type] ?? booking.shoot_type}</div>
      </Section>

      <Section title="Amount" right={doc.doc_type === "tax_invoice" && doc.status === "draft" && canUpdate ? <button onClick={() => setShowEdit((v) => !v)} style={btnSecondary}>{showEdit ? "Close" : "Edit lines"}</button> : null}>
        {showEdit ? <EditLinesForm doc={doc} pending={pending} onSave={(edits, reason) => run(() => updateFinalInvoiceDraft(doc.id, edits, reason))} /> : (
          <div style={{ display: "grid", gap: 4, font: "400 13px Inter", color: "#2A2120" }}>
            {lineEntries.map(([k, v]) => <Row key={k} label={LINE_LABEL[k]} value={typeof v === "number" ? formatINR(v) : String(v ?? "—")} />)}
            {doc.lines.against_doc_number ? <Row label="Against" value={String(doc.lines.against_doc_number)} /> : null}
            <Row label="Taxable value" value={formatINR(doc.taxable_paise)} strong />
            {doc.gst.mode === "intra" ? (
              <>
                <Row label="CGST" value={formatINR(doc.gst.cgst)} />
                <Row label="SGST" value={formatINR(doc.gst.sgst)} />
              </>
            ) : <Row label="IGST" value={formatINR(doc.gst.igst)} />}
            <Row label="Total" value={formatINR(doc.total_paise)} strong />
          </div>
        )}
        {doc.line_edits.length > 0 ? (
          <div style={{ marginTop: 10, borderTop: "1px solid #DDD9D0", paddingTop: 8 }}>
            <div style={{ font: "600 11px Inter", color: "#635B55", textTransform: "uppercase", marginBottom: 4 }}>Line changes</div>
            {doc.line_edits.map((e, i) => (
              <div key={i} style={{ font: "400 12px Inter", color: "#635B55" }}>
                {LINE_LABEL[e.field] ?? e.field}: {formatINR(e.old)} → {formatINR(e.new)} — {e.reason}
              </div>
            ))}
          </div>
        ) : null}
      </Section>

      {canTakePayment ? (
        <Section title="Payments" right={canRecordPayment ? <button onClick={() => setShowPaymentForm((v) => !v)} style={btnSecondary}>{showPaymentForm ? "Close" : "Record payment"}</button> : null}>
          <Row label="Received (cleared)" value={`${formatINR(settledPaise)} of ${formatINR(doc.total_paise)}`} strong />
          {showPaymentForm ? (
            <RecordPaymentForm documentId={doc.id} bookingId={doc.booking_id} onDone={() => { setShowPaymentForm(false); router.refresh(); }} />
          ) : null}
          {payments.length > 0 ? (
            <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
              {payments.map((p) => (
                <PaymentRowView key={p.id} payment={p} pending={pending} canManage={canManagePayment}
                  onChequeStatus={(s) => run(() => setChequeStatus(p.id, s))}
                  onReverse={(reason) => run(() => reversePayment(p.id, reason))} />
              ))}
            </div>
          ) : null}
        </Section>
      ) : null}

      <Section title="Actions">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {doc.status === "draft" && isSuperAdmin ? (
            <button disabled={pending || placeholdersBlockBilling} onClick={() => run(() => approveDocument(doc.id))} style={btnPrimary}>Approve &amp; Issue</button>
          ) : null}
          {doc.status === "draft" && !isSuperAdmin ? <p style={{ font: "400 11.5px Inter", color: "#635B55" }}>Only a founder (Super Admin) can approve and issue this document.</p> : null}
          {doc.status === "draft" && canUpdate ? <DiscardButton pending={pending} onDiscard={(reason) => run(() => cancelDraft(doc.id, reason))} /> : null}
          {doc.status === "issued" ? <MarkSentButton pending={pending} already={Boolean(doc.sent_at)} onSend={(ch) => run(() => markDocumentSent(doc.id, ch))} /> : null}
          {doc.status === "issued" ? <Link href={`/invoices/${doc.id}/print`} style={btnSecondary as React.CSSProperties}>Print view →</Link> : null}
          {doc.status === "issued" && doc.doc_type === "tax_invoice" && canCreate ? <button disabled={pending} onClick={() => setShowAgainst((v) => !v)} style={btnSecondary}>{showAgainst ? "Close" : "Create credit note"}</button> : null}
          {doc.status === "issued" && doc.doc_type === "receipt_voucher" && canCreate ? <button disabled={pending} onClick={() => setShowAgainst((v) => !v)} style={btnSecondary}>{showAgainst ? "Close" : "Create refund voucher"}</button> : null}
          {doc.status === "issued" && doc.doc_type === "proforma" && canCreate ? <button disabled={pending} onClick={() => setShowReceipt((v) => !v)} style={btnSecondary}>{showReceipt ? "Close" : "Record advance received"}</button> : null}
        </div>
        {doc.sent_at ? <p style={{ font: "400 11.5px Inter", color: "#635B55", marginTop: 8 }}>Sent {fmtDateIST(doc.sent_at)} via {doc.sent_channel}.</p> : null}
        {showAgainst ? (
          <AgainstForm pending={pending} onCreate={(taxable, gst, reason) =>
            run(() => doc.doc_type === "tax_invoice" ? createCreditNote(doc.id, taxable, gst, reason) : createRefundVoucher(doc.id, taxable, gst, reason))} />
        ) : null}
        {showReceipt ? (
          <ReceiptForm pending={pending} maxRupees={doc.total_paise / 100} onCreate={(amount) => run(() => createAdvanceReceipt(doc.booking_id, amount))} />
        ) : null}
      </Section>

      {related.length > 0 ? (
        <Section title="Other documents on this booking">
          <div style={{ display: "grid", gap: 6 }}>
            {related.map((r) => (
              <Link key={r.id} href={`/invoices/${r.id}`} style={{ display: "flex", justifyContent: "space-between", padding: "8px 10px", border: "1px solid #DDD9D0", borderRadius: 8, textDecoration: "none", color: "inherit", font: "400 13px Inter" }}>
                <span>{DOC_TYPE_LABEL[r.doc_type] ?? r.doc_type}</span>
                <span>{r.doc_number ?? "(draft)"}</span>
              </Link>
            ))}
          </div>
        </Section>
      ) : null}
    </main>
  );
}

function EditLinesForm({ doc, pending, onSave }: { doc: Doc; pending: boolean; onSave: (edits: { overtimePaise?: number; addonsTotalPaise?: number; discountPaise?: number }, reason: string) => void }) {
  const [addons, setAddons] = useState(String(Number(doc.lines.addons_total_paise ?? 0) / 100));
  const [discount, setDiscount] = useState(String(Number(doc.lines.discount_paise ?? 0) / 100));
  const [overtime, setOvertime] = useState(String(Number(doc.lines.overtime_paise ?? 0) / 100));
  const [reason, setReason] = useState("");

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
        <Field label="Add-ons (₹)" value={addons} onChange={setAddons} />
        <Field label="Discount (₹)" value={discount} onChange={setDiscount} />
        <Field label="Overtime (₹)" value={overtime} onChange={setOvertime} />
      </div>
      <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for the change (required)" style={inputStyle} />
      <div>
        <button disabled={pending} onClick={() => onSave({
          addonsTotalPaise: Math.round(Number(addons) * 100), discountPaise: Math.round(Number(discount) * 100), overtimePaise: Math.round(Number(overtime) * 100),
        }, reason)} style={btnPrimary}>Save changes</button>
      </div>
    </div>
  );
}
function AgainstForm({ pending, onCreate }: { pending: boolean; onCreate: (taxableRupees: number, gstRupees: number, reason: string) => void }) {
  const [taxable, setTaxable] = useState("0");
  const [gst, setGst] = useState("0");
  const [reason, setReason] = useState("");
  return (
    <div style={{ display: "grid", gap: 8, marginTop: 10, borderTop: "1px solid #DDD9D0", paddingTop: 10 }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <Field label="Taxable amount (₹)" value={taxable} onChange={setTaxable} />
        <Field label="GST amount (₹)" value={gst} onChange={setGst} />
      </div>
      <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (required)" style={inputStyle} />
      <div><button disabled={pending} onClick={() => onCreate(Number(taxable), Number(gst), reason)} style={btnPrimary}>Create draft</button></div>
    </div>
  );
}
function ReceiptForm({ pending, maxRupees, onCreate }: { pending: boolean; maxRupees: number; onCreate: (amountRupees: number) => void }) {
  const [amount, setAmount] = useState(String(maxRupees));
  return (
    <div style={{ display: "grid", gap: 8, marginTop: 10, borderTop: "1px solid #DDD9D0", paddingTop: 10 }}>
      <Field label={`Amount received (₹, up to ${maxRupees})`} value={amount} onChange={setAmount} />
      <div><button disabled={pending} onClick={() => onCreate(Number(amount))} style={btnPrimary}>Create draft</button></div>
    </div>
  );
}
function RecordPaymentForm({ documentId, bookingId, onDone }: { documentId: number; bookingId: number; onDone: () => void }) {
  const [state, setState] = useState<PaymentFormState>({});
  const [pending, setPending] = useState(false);
  const [mode, setMode] = useState("cash");
  const today = new Date().toISOString().slice(0, 10);

  async function submit(formData: FormData) {
    setPending(true);
    const r = await recordPayment(documentId, bookingId, formData);
    setPending(false);
    setState(r);
    if (r.ok) onDone();
  }

  return (
    <form action={submit} style={{ display: "grid", gap: 8, marginTop: 10, borderTop: "1px solid #DDD9D0", paddingTop: 10 }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
        <label style={{ display: "grid", gap: 4, font: "600 11.5px Inter" }}>Amount (₹)<input name="amount_rupees" type="number" min={0} required style={inputStyle} /></label>
        <label style={{ display: "grid", gap: 4, font: "600 11.5px Inter" }}>TDS (₹, optional)<input name="tds_rupees" type="number" min={0} style={inputStyle} /></label>
        <label style={{ display: "grid", gap: 4, font: "600 11.5px Inter" }}>Date<input name="payment_date" type="date" defaultValue={today} max={today} required style={inputStyle} /></label>
      </div>
      <label style={{ display: "grid", gap: 4, font: "600 11.5px Inter" }}>Mode
        <select name="mode" value={mode} onChange={(e) => setMode(e.target.value)} style={inputStyle}>
          {Object.entries(MODE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <input name="reference" placeholder="Reference (UPI/bank ref, cheque no., or last 4 digits + approval code)" style={inputStyle} />
      <input name="proof_note" placeholder="Proof note (optional — no file upload yet)" style={inputStyle} />
      {state.needsCashLimitConfirm ? (
        <label style={{ display: "flex", alignItems: "center", gap: 8, font: "500 12.5px Inter", color: "#8A4B12" }}>
          <input type="checkbox" name="override_cash_limit" /> Override the ₹2,00,000 cash limit for this client (Super Admin only)
        </label>
      ) : null}
      {state.error ? <p role="alert" style={{ font: "500 12.5px Inter", color: "#8A2A20", margin: 0 }}>{state.error}</p> : null}
      <div><button type="submit" disabled={pending} style={btnPrimary}>{pending ? "Saving…" : "Record payment"}</button></div>
    </form>
  );
}
function PaymentRowView({ payment, pending, canManage, onChequeStatus, onReverse }: {
  payment: PaymentRow; pending: boolean; canManage: boolean;
  onChequeStatus: (s: "deposited" | "cleared" | "bounced") => void; onReverse: (reason: string) => void;
}) {
  const [reversing, setReversing] = useState(false);
  const [reason, setReason] = useState("");
  const colors: Record<string, { bg: string; ink: string }> = {
    received: { bg: "#F7E3C9", ink: "#8A4B12" }, deposited: { bg: "#D3E4FA", ink: "#144A8F" },
    cleared: { bg: "#D6ECDF", ink: "#1B5E3B" }, bounced: { bg: "#F3D9D5", ink: "#8A2A20" }, reversed: { bg: "#EFEDE8", ink: "#635B55" },
  };
  const c = colors[payment.status] ?? colors.cleared;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, padding: "8px 10px", border: "1px solid #DDD9D0", borderRadius: 8, font: "400 13px Inter" }}>
      <span style={{ minWidth: 90 }}>{fmtDateIST(payment.payment_date)}</span>
      <span style={{ flex: 1 }}>{MODE_LABEL[payment.mode] ?? payment.mode}{payment.reference ? ` — ${payment.reference}` : ""}</span>
      <span style={{ fontWeight: 600 }}>{formatINR(payment.amount_paise)}{payment.tds_paise > 0 ? ` + ${formatINR(payment.tds_paise)} TDS` : ""}</span>
      <span style={{ display: "inline-flex", alignItems: "center", height: 20, padding: "0 8px", borderRadius: 999, background: c.bg, color: c.ink, font: "600 11px Inter" }}>{PAYMENT_STATUS_LABEL[payment.status] ?? payment.status}</span>
      {payment.cash_limit_overridden ? <span style={{ font: "500 11px Inter", color: "#8A4B12" }}>(cash limit overridden)</span> : null}
      {canManage && payment.mode === "cheque" && payment.status === "received" ? (
        <>
          <button disabled={pending} onClick={() => onChequeStatus("deposited")} style={btnSecondary}>Mark deposited</button>
          <button disabled={pending} onClick={() => onChequeStatus("bounced")} style={{ ...btnSecondary, borderColor: "#8A2A20", color: "#8A2A20" }}>Bounced</button>
        </>
      ) : null}
      {canManage && payment.mode === "cheque" && payment.status === "deposited" ? (
        <>
          <button disabled={pending} onClick={() => onChequeStatus("cleared")} style={btnSecondary}>Mark cleared</button>
          <button disabled={pending} onClick={() => onChequeStatus("bounced")} style={{ ...btnSecondary, borderColor: "#8A2A20", color: "#8A2A20" }}>Bounced</button>
        </>
      ) : null}
      {canManage && payment.status !== "reversed" && payment.status !== "bounced" ? (
        reversing ? (
          <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason" style={{ ...inputStyle, width: 140 }} />
            <button disabled={pending || !reason.trim()} onClick={() => onReverse(reason)} style={{ ...btnSecondary, borderColor: "#8A2A20", color: "#8A2A20" }}>Confirm</button>
            <button onClick={() => setReversing(false)} style={linkBtn}>Cancel</button>
          </span>
        ) : <button disabled={pending} onClick={() => setReversing(true)} style={linkBtn}>Reverse</button>
      ) : null}
      {payment.status === "reversed" && payment.reversed_reason ? <span style={{ font: "400 11.5px Inter", color: "#635B55" }}>— {payment.reversed_reason}</span> : null}
    </div>
  );
}
function DiscardButton({ pending, onDiscard }: { pending: boolean; onDiscard: (reason: string) => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  if (!open) return <button disabled={pending} onClick={() => setOpen(true)} style={{ ...btnSecondary, borderColor: "#8A2A20", color: "#8A2A20" }}>Discard draft</button>;
  return (
    <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
      <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason" style={{ ...inputStyle, width: 180 }} />
      <button disabled={pending || !reason.trim()} onClick={() => onDiscard(reason)} style={{ ...btnSecondary, borderColor: "#8A2A20", color: "#8A2A20" }}>Confirm</button>
      <button onClick={() => setOpen(false)} style={linkBtn}>Cancel</button>
    </span>
  );
}
function MarkSentButton({ pending, already, onSend }: { pending: boolean; already: boolean; onSend: (channel: string) => void }) {
  const [open, setOpen] = useState(false);
  if (!open) return <button disabled={pending} onClick={() => setOpen(true)} style={btnSecondary}>{already ? "Resend (mark sent)" : "Mark sent"}</button>;
  return (
    <span style={{ display: "flex", gap: 6 }}>
      {["Email", "WhatsApp", "In person"].map((ch) => <button key={ch} disabled={pending} onClick={() => { onSend(ch); setOpen(false); }} style={btnSecondary}>{ch}</button>)}
      <button onClick={() => setOpen(false)} style={linkBtn}>Cancel</button>
    </span>
  );
}
function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return <label style={{ display: "grid", gap: 4, font: "600 11.5px Inter" }}>{label}<input type="number" value={value} onChange={(e) => onChange(e.target.value)} style={inputStyle} /></label>;
}
function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return <div style={{ display: "flex", justifyContent: "space-between", font: strong ? "600 13px Inter" : "400 13px Inter" }}><span>{label}</span><span>{value}</span></div>;
}
function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, { bg: string; ink: string }> = {
    draft: { bg: "#EFEDE8", ink: "#635B55" }, issued: { bg: "#D6ECDF", ink: "#1B5E3B" }, cancelled: { bg: "#F3D9D5", ink: "#8A2A20" },
  };
  const c = colors[status] ?? colors.draft;
  return <span style={{ display: "inline-flex", alignItems: "center", height: 26, padding: "0 12px", borderRadius: 999, background: c.bg, color: c.ink, font: "600 12px Inter" }}>{status}</span>;
}
function Banner({ tone, children }: { tone: "warn" | "danger"; children: React.ReactNode }) {
  const colors = tone === "danger" ? { bg: "#F9E3DF", ink: "#8A2A20" } : { bg: "#FDF4D4", ink: "#8A4B12" };
  return <div style={{ padding: "10px 14px", borderRadius: 8, background: colors.bg, color: colors.ink, font: "400 12.5px Inter", marginBottom: 14 }}>{children}</div>;
}
function Section({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, background: "#fff", marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
        <h2 style={{ font: "600 13px Inter", color: "#635B55", textTransform: "uppercase", letterSpacing: "0.03em", margin: 0 }}>{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

const inputStyle: React.CSSProperties = { height: 34, fontSize: 13, padding: "0 8px", border: "1px solid #756A63", borderRadius: 6 };
const btnPrimary: React.CSSProperties = { height: 34, padding: "0 14px", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 12.5px Inter", cursor: "pointer" };
const btnSecondary: React.CSSProperties = { height: 34, padding: "0 14px", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 12.5px Inter", cursor: "pointer", textDecoration: "none", display: "inline-flex", alignItems: "center" };
const linkBtn: React.CSSProperties = { background: "none", border: "none", padding: 0, font: "600 12px Inter", color: "#836536", textDecoration: "underline", cursor: "pointer" };
