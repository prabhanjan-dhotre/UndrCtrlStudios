"use client";
// Lead detail: edit, status transitions + timeline (LD-04), convert to booking (LD-06).
// Status changes/activities are fire-and-refresh (router.refresh()) rather than useActionState,
// since several independent small actions live on one page (unlike the single-form client/
// booking detail pages) — one shared `pending` + `router.refresh()` keeps that simple.
import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  updateLead, setLeadStatus, addActivity, markPdfSent, convertLeadToBooking,
  type ConvertFormState,
} from "../actions";
import { fmtDateIST, fmtDateTimeIST } from "@/lib/booking-ui";

type Lead = {
  id: number; name: string; company: string | null; phone: string | null; email: string | null;
  source: string; referrer_name: string | null; instagram_handle: string | null; shoot_type_interest: string | null;
  rough_dates: string | null; lead_notes: string | null; assigned_to: string | null; status: string;
  next_follow_up_at: string | null; follow_up_note: string | null; lost_reason: string | null;
  studio_pdf_sent_at: string | null; studio_pdf_sent_channel: string | null;
  converted_client_id: number | null; converted_booking_id: number | null; created_at: string;
};
type Activity = { id: number; kind: string; body: string | null; created_at: string; authorName: string | null };

const STATUS_LABEL: Record<string, string> = {
  new: "New", contacted: "Contacted", pdf_sent: "PDF Sent", converted: "Converted", lost: "Lost",
};
const KIND_LABEL: Record<string, string> = {
  call: "Call", message: "Message", note: "Note", status_change: "Status change", pdf_sent: "PDF sent",
};

export function LeadDetailClient({ lead, activities, canEdit, sources, lostReasons, users, sets, convertedBooking }: {
  lead: Lead; activities: Activity[]; canEdit: boolean; sources: string[]; lostReasons: string[];
  users: { id: string; full_name: string }[]; sets: { id: number; name: string }[];
  convertedBooking: { id: number; booking_no: string } | null;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [showConvert, setShowConvert] = useState(false);
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  const open = lead.status !== "converted" && lead.status !== "lost";

  function changeStatus(status: string, lostReason?: string) {
    setMsg(null);
    startTransition(async () => {
      const r = await setLeadStatus(lead.id, status, lostReason);
      if (r.error) setMsg(r.error);
      else router.refresh();
    });
  }
  function sendPdf(channel: string) {
    setMsg(null);
    startTransition(async () => {
      const r = await markPdfSent(lead.id, channel);
      if (r.error) setMsg(r.error);
      else router.refresh();
    });
  }

  return (
    <main style={{ padding: 16, maxWidth: 760, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/leads" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Leads</Link>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "10px 0 16px", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: 0 }}>{lead.name}</h1>
          {lead.company ? <p style={{ font: "400 13px Inter", color: "#635B55", margin: "2px 0 0" }}>{lead.company}</p> : null}
        </div>
        <span style={{ display: "inline-flex", alignItems: "center", height: 26, padding: "0 12px", borderRadius: 999, background: "#EFEDE8", color: "#2A2120", font: "600 12px Inter" }}>
          {STATUS_LABEL[lead.status] ?? lead.status}
        </span>
      </div>

      {msg ? <p role="alert" style={{ font: "500 12.5px Inter", color: "#8A2A20", marginBottom: 10 }}>{msg}</p> : null}

      {lead.status === "converted" && convertedBooking ? (
        <Section title="Converted">
          <Link href={`/bookings/${convertedBooking.id}`} style={{ font: "600 13px Inter", color: "#836536" }}>
            → View booking {convertedBooking.booking_no}
          </Link>
        </Section>
      ) : null}
      {lead.status === "lost" ? (
        <Section title="Lost"><p style={{ font: "400 13px Inter", color: "#635B55", margin: 0 }}>Reason: {lead.lost_reason}</p></Section>
      ) : null}

      <Section title="Details" right={canEdit && !editing ? <button onClick={() => setEditing(true)} style={btnSecondary}>Edit</button> : null}>
        {editing ? (
          <LeadEditForm lead={lead} sources={sources} users={users} onSaved={() => { setEditing(false); router.refresh(); }} onCancel={() => setEditing(false)} />
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, font: "400 13px Inter", color: "#2A2120" }}>
            <Row label="Phone" value={lead.phone ?? "—"} />
            <Row label="Email" value={lead.email ?? "—"} />
            <Row label="Source" value={lead.source} />
            {lead.referrer_name ? <Row label="Referrer" value={lead.referrer_name} /> : null}
            <Row label="Instagram" value={lead.instagram_handle ?? "—"} />
            <Row label="Shoot type interest" value={lead.shoot_type_interest ?? "—"} />
            <Row label="Rough dates" value={lead.rough_dates ?? "—"} />
            <Row label="Assigned to" value={users.find((u) => u.id === lead.assigned_to)?.full_name ?? "Unassigned"} />
            <Row label="Next follow-up" value={lead.next_follow_up_at ? fmtDateIST(lead.next_follow_up_at) : "—"} />
            <Row label="Follow-up note" value={lead.follow_up_note ?? "—"} />
            {lead.lead_notes ? <div style={{ gridColumn: "1 / -1" }}><Row label="Notes" value={lead.lead_notes} /></div> : null}
          </div>
        )}
      </Section>

      {canEdit && open ? (
        <Section title="Actions">
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {lead.status === "new" ? <button disabled={pending} onClick={() => changeStatus("contacted")} style={btnSecondary}>Mark Contacted</button> : null}
            <PdfSendButton disabled={pending} onSend={sendPdf} already={Boolean(lead.studio_pdf_sent_at)} />
            <LostButton disabled={pending} reasons={lostReasons} onLost={(reason) => changeStatus("lost", reason)} />
            <button disabled={pending} onClick={() => setShowConvert((v) => !v)} style={btnPrimary}>
              {showConvert ? "Close" : "Convert to booking"}
            </button>
          </div>
          {lead.studio_pdf_sent_at ? (
            <p style={{ font: "400 11.5px Inter", color: "#635B55", margin: "8px 0 0" }}>
              Studio PDF sent {fmtDateTimeIST(lead.studio_pdf_sent_at)} via {lead.studio_pdf_sent_channel}.
            </p>
          ) : null}
        </Section>
      ) : null}

      {showConvert ? <ConvertSection leadId={lead.id} lead={lead} sets={sets} onDone={() => setShowConvert(false)} /> : null}

      <Section title="Timeline">
        {canEdit ? <AddActivityForm leadId={lead.id} onAdded={() => router.refresh()} /> : null}
        <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
          {activities.map((a) => (
            <div key={a.id} style={{ borderLeft: "2px solid #DDD9D0", paddingLeft: 10 }}>
              <div style={{ font: "600 11.5px Inter", color: "#635B55" }}>
                {KIND_LABEL[a.kind] ?? a.kind} · {fmtDateTimeIST(a.created_at)}{a.authorName ? ` · ${a.authorName}` : ""}
              </div>
              {a.body ? <div style={{ font: "400 13px Inter", color: "#2A2120" }}>{a.body}</div> : null}
            </div>
          ))}
          {activities.length === 0 ? <p style={{ font: "400 13px Inter", color: "#635B55" }}>No activity logged yet.</p> : null}
        </div>
      </Section>
    </main>
  );
}

function PdfSendButton({ disabled, onSend, already }: { disabled: boolean; onSend: (channel: string) => void; already: boolean }) {
  const [open, setOpen] = useState(false);
  if (!open) return <button disabled={disabled} onClick={() => setOpen(true)} style={btnSecondary}>{already ? "Resend PDF" : "Mark PDF Sent"}</button>;
  return (
    <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
      {["Instagram", "Email", "WhatsApp"].map((ch) => (
        <button key={ch} disabled={disabled} onClick={() => { onSend(ch); setOpen(false); }} style={btnSecondary}>{ch}</button>
      ))}
      <button onClick={() => setOpen(false)} style={linkBtn}>Cancel</button>
    </span>
  );
}

function LostButton({ disabled, reasons, onLost }: { disabled: boolean; reasons: string[]; onLost: (reason: string) => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(reasons[0] ?? "");
  if (!open) return <button disabled={disabled} onClick={() => setOpen(true)} style={btnSecondary}>Mark Lost</button>;
  return (
    <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
      <select value={reason} onChange={(e) => setReason(e.target.value)} style={inputStyleSmall}>
        {reasons.map((r) => <option key={r} value={r}>{r}</option>)}
      </select>
      <button disabled={disabled} onClick={() => { onLost(reason); setOpen(false); }} style={btnSecondary}>Confirm</button>
      <button onClick={() => setOpen(false)} style={linkBtn}>Cancel</button>
    </span>
  );
}

function AddActivityForm({ leadId, onAdded }: { leadId: number; onAdded: () => void }) {
  const [kind, setKind] = useState<"call" | "message" | "note">("note");
  const [body, setBody] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function submit() {
    setError(null);
    startTransition(async () => {
      const r = await addActivity(leadId, kind, body);
      if (r.error) setError(r.error);
      else { setBody(""); onAdded(); }
    });
  }

  return (
    <div style={{ display: "grid", gap: 6 }}>
      <div style={{ display: "flex", gap: 8 }}>
        <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} style={inputStyleSmall}>
          <option value="note">Note</option>
          <option value="call">Call</option>
          <option value="message">Message</option>
        </select>
        <input value={body} onChange={(e) => setBody(e.target.value)} placeholder="What happened?" style={{ ...inputStyleSmall, flex: 1 }} />
        <button disabled={pending} onClick={submit} style={btnSecondary}>Log</button>
      </div>
      {error ? <p style={{ font: "500 12px Inter", color: "#8A2A20", margin: 0 }}>{error}</p> : null}
    </div>
  );
}

function LeadEditForm({ lead, sources, users, onSaved, onCancel }: {
  lead: Lead; sources: string[]; users: { id: string; full_name: string }[]; onSaved: () => void; onCancel: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function submit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const r = await updateLead(lead.id, formData);
      if (r.error) setError(r.error);
      else onSaved();
    });
  }

  return (
    <form action={submit} style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Field label="Name" name="name" defaultValue={lead.name} required />
        <Field label="Company" name="company" defaultValue={lead.company ?? ""} />
        <Field label="Phone" name="phone" defaultValue={lead.phone ?? ""} />
        <Field label="Email" name="email" type="email" defaultValue={lead.email ?? ""} />
        <label style={labelStyle}>Source
          <select name="source" defaultValue={lead.source} style={inputStyle}>
            {sources.includes(lead.source) ? null : <option value={lead.source}>{lead.source}</option>}
            {sources.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <Field label="Referrer name" name="referrer_name" defaultValue={lead.referrer_name ?? ""} />
        <Field label="Instagram handle" name="instagram_handle" defaultValue={lead.instagram_handle ?? ""} />
        <Field label="Shoot type interest" name="shoot_type_interest" defaultValue={lead.shoot_type_interest ?? ""} />
        <Field label="Rough dates" name="rough_dates" defaultValue={lead.rough_dates ?? ""} />
        <label style={labelStyle}>Assigned to
          <select name="assigned_to" defaultValue={lead.assigned_to ?? ""} style={inputStyle}>
            <option value="">Unassigned</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
          </select>
        </label>
        <Field label="Next follow-up" name="next_follow_up_at" type="date" defaultValue={lead.next_follow_up_at ? lead.next_follow_up_at.slice(0, 10) : ""} />
        <Field label="Follow-up note" name="follow_up_note" defaultValue={lead.follow_up_note ?? ""} />
      </div>
      <label style={labelStyle}>Notes
        <textarea name="lead_notes" rows={3} defaultValue={lead.lead_notes ?? ""} style={textareaStyle} />
      </label>
      {error ? <p style={{ font: "500 12.5px Inter", color: "#8A2A20", margin: 0 }}>{error}</p> : null}
      <div style={{ display: "flex", gap: 8 }}>
        <button type="submit" disabled={pending} style={btnPrimary}>{pending ? "Saving…" : "Save changes"}</button>
        <button type="button" onClick={onCancel} style={btnSecondary}>Cancel</button>
      </div>
    </form>
  );
}

const convertInitial: ConvertFormState = {};

function ConvertSection({ leadId, lead, sets, onDone }: {
  leadId: number; lead: Lead; sets: { id: number; name: string }[]; onDone: () => void;
}) {
  const boundConvert = (prev: ConvertFormState, formData: FormData) => convertLeadToBooking(leadId, prev, formData);
  const [state, formAction, pending] = useActionState(boundConvert, convertInitial);

  return (
    <Section title="Convert to booking">
      <form action={formAction} style={{ display: "grid", gap: 10 }}>
        <p style={{ font: "400 12px Inter", color: "#635B55", margin: 0 }}>
          Creates (or reuses) the client by mobile number, then an Enquiry booking on the sets/slot below —
          pricing is filled in later, same as any other Enquiry.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <Field label="Mobile (+91…)" name="mobile" defaultValue={lead.phone && /^\+91[0-9]{10}$/.test(lead.phone) ? lead.phone : "+91"} required />
          <Field label="Contact name" name="contact_name" defaultValue={lead.name} required />
          <Field label="Company name" name="company_name" defaultValue={lead.company ?? ""} />
          <Field label="Email" name="email" type="email" defaultValue={lead.email ?? ""} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
          <Field label="Date" name="date" type="date" required />
          <Field label="Start" name="start_time" type="time" required />
          <Field label="End" name="end_time" type="time" required />
        </div>
        <Field label="Call minutes" name="call_minutes" type="number" defaultValue="60" />
        <label style={labelStyle}>Shoot type
          <select name="shoot_type" defaultValue="other" style={inputStyle}>
            <option value="still">Still</option>
            <option value="video">Video</option>
            <option value="video_stills">Video + Stills</option>
            <option value="podcast">Podcast</option>
            <option value="other">Other</option>
          </select>
        </label>
        <fieldset style={{ border: "1px solid #DDD9D0", borderRadius: 8, padding: 12 }}>
          <legend style={{ font: "600 12px Inter", padding: "0 6px" }}>Sets</legend>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {sets.map((s) => <label key={s.id} style={{ display: "flex", alignItems: "center", gap: 8, font: "400 13px Inter" }}><input type="checkbox" name="set_ids" value={s.id} /> {s.name}</label>)}
          </div>
        </fieldset>
        <label style={labelStyle}>Notes
          <textarea name="notes" rows={2} defaultValue={lead.lead_notes ?? ""} style={textareaStyle} />
        </label>
        {state.error ? <p role="alert" style={{ font: "500 12.5px Inter", color: "#8A2A20", margin: 0 }}>{state.error}</p> : null}
        <div style={{ display: "flex", gap: 8 }}>
          <button type="submit" disabled={pending} style={btnPrimary}>{pending ? "Checking availability…" : "Create booking & convert"}</button>
          <button type="button" onClick={onDone} style={btnSecondary}>Cancel</button>
        </div>
      </form>
    </Section>
  );
}

function Field({ label, name, type = "text", required, defaultValue }: {
  label: string; name: string; type?: string; required?: boolean; defaultValue?: string;
}) {
  return <label style={labelStyle}>{label}<input name={name} type={type} required={required} defaultValue={defaultValue} style={inputStyle} /></label>;
}
function Row({ label, value }: { label: string; value: string }) {
  return <div><span style={{ color: "#635B55", font: "600 11px Inter", textTransform: "uppercase" }}>{label}</span><div>{value}</div></div>;
}
function Section({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, background: "#fff", marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <h2 style={{ font: "600 13px Inter", color: "#635B55", textTransform: "uppercase", letterSpacing: "0.03em", margin: 0 }}>{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

const labelStyle: React.CSSProperties = { display: "grid", gap: 6, font: "600 12px Inter" };
const inputStyle: React.CSSProperties = { height: 36, fontSize: 14, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, background: "#fff" };
const inputStyleSmall: React.CSSProperties = { height: 30, fontSize: 13, padding: "0 8px", border: "1px solid #756A63", borderRadius: 6, background: "#fff" };
const textareaStyle: React.CSSProperties = { fontSize: 14, padding: 8, border: "1px solid #756A63", borderRadius: 6, background: "#fff", resize: "vertical" };
const btnPrimary: React.CSSProperties = { height: 36, padding: "0 16px", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 13px Inter", cursor: "pointer" };
const btnSecondary: React.CSSProperties = { height: 32, padding: "0 12px", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 12px Inter", cursor: "pointer" };
const linkBtn: React.CSSProperties = { background: "none", border: "none", padding: 0, font: "600 12px Inter", color: "#836536", textDecoration: "underline", cursor: "pointer" };
