"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { assignTicket, startProgress, resolveTicket, closeTicket, attachTicketPhoto } from "../actions";
import { FileUploadButton, ViewFileLink } from "@/components/file-upload-button";
import { formatINR } from "@/lib/money";
import { fmtDateIST, fmtDateTimeIST } from "@/lib/booking-ui";

const STATUS_LABEL: Record<string, string> = { reported: "Reported", assigned: "Assigned", in_progress: "In Progress", resolved: "Resolved", closed: "Closed" };
const STATUS_COLOR: Record<string, { bg: string; ink: string }> = {
  reported: { bg: "#EFEDE8", ink: "#635B55" }, assigned: { bg: "#D3E4FA", ink: "#144A8F" },
  in_progress: { bg: "#F7E3C9", ink: "#8A4B12" }, resolved: { bg: "#D6ECDF", ink: "#1B5E3B" }, closed: { bg: "#D6ECDF", ink: "#1B5E3B" },
};
const PRIORITY_LABEL: Record<string, string> = { low: "Low", normal: "Normal", urgent: "Urgent", blocks_studio: "Blocks Studio" };

type Ticket = {
  id: number; ticket_no: string; title: string; description: string | null; photo_paths: string[];
  priority: string; trigger: string; status: string; expected_date: string | null;
  cost_estimate_paise: number | null; final_cost_paise: number | null; bill_path: string | null; created_at: string;
  assets: { id: number; asset_tag: string; name: string } | null; vendors: { id: number; name: string; trade: string | null; phone: string | null } | null;
  expense_id: number | null;
};
type EventRow = { id: number; from_status: string | null; to_status: string; note: string | null; created_at: string; authorName: string | null };
type VendorOpt = { id: number; name: string; trade: string | null };

export function TicketDetailClient({ ticket, events, vendors, isManagerOrAbove }: { ticket: Ticket; events: EventRow[]; vendors: VendorOpt[]; isManagerOrAbove: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [showAssign, setShowAssign] = useState(false);
  const [showProgress, setShowProgress] = useState(false);
  const [showResolve, setShowResolve] = useState(false);
  const [showClose, setShowClose] = useState(false);

  function run(action: () => Promise<{ error?: string; ok?: boolean }>) {
    setMsg(null);
    startTransition(async () => {
      const r = await action();
      if (r.error) setMsg({ text: r.error, ok: false });
      else { setShowAssign(false); setShowProgress(false); setShowResolve(false); setShowClose(false); router.refresh(); }
    });
  }
  function onPhoto(path: string) {
    run(() => attachTicketPhoto(ticket.id, path));
  }

  return (
    <main style={{ padding: 16, maxWidth: 720, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/maintenance" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Maintenance</Link>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "10px 0 16px", flexWrap: "wrap", gap: 10 }}>
        <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: 0 }}><code>{ticket.ticket_no}</code></h1>
        <span style={{ display: "inline-flex", alignItems: "center", height: 26, padding: "0 12px", borderRadius: 999, background: STATUS_COLOR[ticket.status]?.bg, color: STATUS_COLOR[ticket.status]?.ink, font: "600 12px Inter" }}>{STATUS_LABEL[ticket.status]}</span>
      </div>
      {msg ? <p role={msg.ok ? undefined : "alert"} style={{ font: "500 12.5px Inter", color: msg.ok ? "#1B5E3B" : "#8A2A20", marginBottom: 10 }}>{msg.text}</p> : null}

      <Section title="Details">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, font: "400 13px Inter", color: "#2A2120" }}>
          <Row label="Title" value={ticket.title} />
          <Row label="Priority" value={PRIORITY_LABEL[ticket.priority] ?? ticket.priority} />
          <Row label="Trigger" value={ticket.trigger.replace(/_/g, " ")} />
          <Row label="Asset" value={ticket.assets ? `${ticket.assets.asset_tag} — ${ticket.assets.name}` : "—"} />
          <Row label="Vendor" value={ticket.vendors ? `${ticket.vendors.name}${ticket.vendors.trade ? ` (${ticket.vendors.trade})` : ""}` : "—"} />
          <Row label="Expected date" value={ticket.expected_date ? fmtDateIST(ticket.expected_date) : "—"} />
          <Row label="Cost estimate" value={ticket.cost_estimate_paise ? formatINR(ticket.cost_estimate_paise) : "—"} />
          <Row label="Final cost" value={ticket.final_cost_paise ? formatINR(ticket.final_cost_paise) : "—"} />
        </div>
        {ticket.description ? <div style={{ marginTop: 8 }}><Row label="Description" value={ticket.description} /></div> : null}
        {ticket.expense_id ? <p style={{ font: "400 11.5px Inter", color: "#635B55", marginTop: 8 }}>Expense #{ticket.expense_id} created in Accounts — unconfirmed until Accounts checks it.</p> : null}
      </Section>

      <Section title="Photos">
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {ticket.photo_paths.map((p) => <ViewFileLink key={p} bucket="maintenance" path={p} label="View" />)}
        </div>
        <div style={{ marginTop: 8 }}><FileUploadButton bucket="maintenance" path={`${ticket.id}/${Date.now()}`} label="Add photo" accept="image/*" onUploaded={onPhoto} /></div>
      </Section>

      {ticket.status !== "closed" ? (
        <Section title="Actions">
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {ticket.status === "reported" ? <button disabled={pending} onClick={() => setShowAssign((v) => !v)} style={btnSecondary}>{showAssign ? "Close" : "Assign vendor"}</button> : null}
            {ticket.status === "assigned" ? <button disabled={pending} onClick={() => setShowProgress((v) => !v)} style={btnSecondary}>{showProgress ? "Close" : "Start progress"}</button> : null}
            {ticket.status === "in_progress" ? <button disabled={pending} onClick={() => setShowResolve((v) => !v)} style={btnSecondary}>{showResolve ? "Close" : "Mark resolved"}</button> : null}
            {(ticket.status === "resolved" || ticket.status === "in_progress") ? <button disabled={pending} onClick={() => setShowClose((v) => !v)} style={btnPrimary}>{showClose ? "Close" : "Close ticket"}</button> : null}
          </div>
          {!isManagerOrAbove ? <p style={{ font: "400 11.5px Inter", color: "#635B55", marginTop: 8 }}>Assigning a vendor or closing a ticket needs a Studio Manager or Super Admin.</p> : null}

          {showAssign ? <AssignForm vendors={vendors} pending={pending} onAssign={(v, d) => run(() => assignTicket(ticket.id, v, d))} /> : null}
          {showProgress ? <EstimateForm pending={pending} onSubmit={(c) => run(() => startProgress(ticket.id, c))} /> : null}
          {showResolve ? <NoteForm label="Mark resolved" pending={pending} onSubmit={(n) => run(() => resolveTicket(ticket.id, n))} /> : null}
          {showClose ? <CloseForm pending={pending} onSubmit={(cost, path) => run(() => closeTicket(ticket.id, cost, path))} ticketId={ticket.id} /> : null}
        </Section>
      ) : (
        <Section title="Bill">
          {ticket.bill_path ? <ViewFileLink bucket="maintenance" path={ticket.bill_path} label="View bill" /> : <span style={{ font: "400 13px Inter", color: "#635B55" }}>No bill uploaded.</span>}
        </Section>
      )}

      <Section title="Timeline">
        <div style={{ display: "grid", gap: 8 }}>
          {events.map((e) => (
            <div key={e.id} style={{ borderLeft: "2px solid #DDD9D0", paddingLeft: 10 }}>
              <div style={{ font: "600 11.5px Inter", color: "#635B55" }}>
                {e.from_status ? `${STATUS_LABEL[e.from_status]} → ` : ""}{STATUS_LABEL[e.to_status] ?? e.to_status} · {fmtDateTimeIST(e.created_at)}{e.authorName ? ` · ${e.authorName}` : ""}
              </div>
              {e.note ? <div style={{ font: "400 13px Inter", color: "#2A2120" }}>{e.note}</div> : null}
            </div>
          ))}
        </div>
      </Section>
    </main>
  );
}

function AssignForm({ vendors, pending, onAssign }: { vendors: VendorOpt[]; pending: boolean; onAssign: (vendorId: number, expectedDate: string) => void }) {
  const [vendorId, setVendorId] = useState("");
  const [date, setDate] = useState("");
  return (
    <div style={{ display: "flex", gap: 8, marginTop: 10, borderTop: "1px solid #DDD9D0", paddingTop: 10, flexWrap: "wrap", alignItems: "center" }}>
      <select value={vendorId} onChange={(e) => setVendorId(e.target.value)} style={inputStyle}>
        <option value="">Pick a vendor…</option>
        {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}{v.trade ? ` (${v.trade})` : ""}</option>)}
      </select>
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={inputStyle} />
      <button disabled={pending || !vendorId || !date} onClick={() => onAssign(Number(vendorId), date)} style={btnPrimary}>Assign</button>
    </div>
  );
}
function EstimateForm({ pending, onSubmit }: { pending: boolean; onSubmit: (costEstimateRupees: number | null) => void }) {
  const [cost, setCost] = useState("");
  return (
    <div style={{ display: "flex", gap: 8, marginTop: 10, borderTop: "1px solid #DDD9D0", paddingTop: 10, alignItems: "center" }}>
      <input type="number" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="Cost estimate (₹, optional)" style={inputStyle} />
      <button disabled={pending} onClick={() => onSubmit(cost ? Number(cost) : null)} style={btnPrimary}>Start progress</button>
    </div>
  );
}
function NoteForm({ label, pending, onSubmit }: { label: string; pending: boolean; onSubmit: (note: string) => void }) {
  const [note, setNote] = useState("");
  return (
    <div style={{ display: "flex", gap: 8, marginTop: 10, borderTop: "1px solid #DDD9D0", paddingTop: 10, alignItems: "center" }}>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" style={{ ...inputStyle, flex: 1 }} />
      <button disabled={pending} onClick={() => onSubmit(note)} style={btnPrimary}>{label}</button>
    </div>
  );
}
function CloseForm({ pending, onSubmit, ticketId }: { pending: boolean; onSubmit: (finalCostRupees: number, billPath: string | null) => void; ticketId: number }) {
  const [cost, setCost] = useState("");
  const [billPath, setBillPath] = useState<string | null>(null);
  return (
    <div style={{ display: "grid", gap: 8, marginTop: 10, borderTop: "1px solid #DDD9D0", paddingTop: 10 }}>
      <input type="number" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="Final cost (₹, required)" style={inputStyle} />
      <FileUploadButton bucket="maintenance" path={`${ticketId}/bill`} label={billPath ? "Bill uploaded ✓" : "Upload bill (optional)"} onUploaded={setBillPath} />
      <div><button disabled={pending || !cost} onClick={() => onSubmit(Number(cost), billPath)} style={btnPrimary}>Close ticket &amp; create expense</button></div>
    </div>
  );
}
function Row({ label, value }: { label: string; value: string }) {
  return <div><span style={{ color: "#635B55", font: "600 11px Inter", textTransform: "uppercase" }}>{label}</span><div>{value}</div></div>;
}
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, background: "#fff", marginBottom: 14 }}>
      <h2 style={{ font: "600 13px Inter", color: "#635B55", textTransform: "uppercase", letterSpacing: "0.03em", margin: "0 0 8px" }}>{title}</h2>
      {children}
    </section>
  );
}

const inputStyle: React.CSSProperties = { height: 34, fontSize: 13, padding: "0 8px", border: "1px solid #756A63", borderRadius: 6 };
const btnPrimary: React.CSSProperties = { height: 34, padding: "0 14px", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 12.5px Inter", cursor: "pointer" };
const btnSecondary: React.CSSProperties = { height: 34, padding: "0 14px", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 12.5px Inter", cursor: "pointer" };
