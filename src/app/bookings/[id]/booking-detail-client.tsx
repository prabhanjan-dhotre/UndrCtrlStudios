"use client";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { updateBookingSets, setBookingStatus, startShoot, endShoot, correctShootTime } from "../actions";
import { ensureAdvanceInvoiceDraft, ensureFinalInvoiceDraft } from "@/app/invoices/actions";
import { ensureContractDraft } from "@/app/contracts/actions";
import { ensurePermitChecklist, updatePermit, addPermitLine, attachPermitDocument } from "@/app/permits/actions";
import { FileUploadButton, ViewFileLink } from "@/components/file-upload-button";
import { STATUS_LABEL, STATUS_COLOR, SHOOT_TYPE_LABEL, fmtDateIST, fmtTimeIST, fmtDateTimeIST } from "@/lib/booking-ui";
import { formatINR } from "@/lib/money";

const DOC_TYPE_LABEL: Record<string, string> = {
  proforma: "Advance Invoice", receipt_voucher: "Advance Receipt", tax_invoice: "Final Tax Invoice",
  credit_note: "Credit Note", refund_voucher: "Refund Voucher",
};
const CONTRACT_STATUS_COLOR: Record<string, { bg: string; ink: string }> = {
  draft: { bg: "#EFEDE8", ink: "#635B55" }, sent: { bg: "#D3E4FA", ink: "#144A8F" },
  signed: { bg: "#D6ECDF", ink: "#1B5E3B" }, waived: { bg: "#F7E3C9", ink: "#8A4B12" }, void: { bg: "#F3D9D5", ink: "#8A2A20" },
};
const PERMIT_STATUS_LABEL: Record<string, string> = {
  not_required: "Not required", pending: "Pending", requested: "Requested", received: "Received", rejected: "Rejected", expired: "Expired",
};
type DocRow = { id: number; doc_type: string; status: string; doc_number: string | null; total_paise: number };
type ContractRow = {
  id: number; contract_no: string; status: string; sent_at: string | null; signed_at: string | null;
  signed_by_name: string | null; void_reason: string | null; waived_reason: string | null;
} | null;
type PermitRow = {
  id: number; permit_type: string; needed: string; responsible: string; status: string;
  reference_no: string | null; valid_till: string | null; note: string | null; document_path: string | null;
};
type AddOn = { id: number; name: string; unit: string; rate_paise: number; at_actuals: boolean };

type Booking = {
  id: number; booking_no: string; status: string; shoot_type: string; starts_at: string; ends_at: string;
  call_minutes: number; notes: string | null; hold_expires_at: string | null; cancelled_reason: string | null;
  pricing_snapshot: Record<string, unknown> | null; show_discount_on_pdf: boolean | null;
  green_room: boolean; equipment_notes: string | null; electricity_needed: boolean; electricity_notes: string | null;
  crew_size: number | null; people_on_set: number | null;
  food_on_set: boolean; smoke_haze: boolean; live_animals: boolean; alcohol: boolean;
  timer_started_at: string | null; timer_ended_at: string | null;
};
type Client = { id: number; company_name: string | null; contact_name: string; mobile: string } | null;

export function BookingDetailClient({
  booking, client, occupiedSetIds, occupiedSetNames, allSets, canManage, canEdit, documents,
  contract, permits, canUpdatePermits, canCreatePermits, permitTypes, addOns,
}: {
  booking: Booking; client: Client; occupiedSetIds: number[]; occupiedSetNames: string[];
  allSets: { id: number; name: string }[]; canManage: boolean; canEdit: boolean; documents: DocRow[];
  contract: ContractRow; permits: PermitRow[]; canUpdatePermits: boolean; canCreatePermits: boolean; permitTypes: string[];
  addOns: AddOn[];
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [pending, startTransition] = useTransition();

  function createDraft(kind: "advance" | "final" | "contract" | "permits") {
    startTransition(async () => {
      const r = kind === "advance" ? await ensureAdvanceInvoiceDraft(booking.id)
        : kind === "final" ? await ensureFinalInvoiceDraft(booking.id)
        : kind === "contract" ? await ensureContractDraft(booking.id)
        : await ensurePermitChecklist(booking.id);
      if (r.error) setMsg({ text: r.error, ok: false });
      else { setMsg(null); router.refresh(); }
    });
  }

  const c = STATUS_COLOR[booking.status] ?? STATUS_COLOR.enquiry;
  const isLive = !["cancelled", "payment_completed"].includes(booking.status);

  function doStatus(status: string, cancelledReason?: string) {
    startTransition(async () => {
      const r = await setBookingStatus(booking.id, status, cancelledReason);
      if (r.error) setMsg({ text: r.error, ok: false });
      else { setMsg(null); setCancelling(false); router.refresh(); }
    });
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "10px 0 16px" }}>
        <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: 0 }}><code>{booking.booking_no}</code></h1>
        <span style={{ display: "inline-flex", alignItems: "center", height: 26, padding: "0 12px", borderRadius: 999, background: c.bg, color: c.ink, font: "600 13px Inter" }}>
          {STATUS_LABEL[booking.status] ?? booking.status}
        </span>
      </div>

      {booking.status === "tentative" && booking.hold_expires_at ? (
        <Banner tone="warn">Tentative hold — expires {fmtDateTimeIST(booking.hold_expires_at)}. Nothing is released automatically; a Studio Manager decides.</Banner>
      ) : null}
      {booking.status === "cancelled" && booking.cancelled_reason ? (
        <Banner tone="danger">Cancelled — {booking.cancelled_reason}</Banner>
      ) : null}

      <Section title="Client">
        {client ? (
          <>
            <div style={{ font: "600 14px Inter", color: "#2A2120" }}>{client.company_name ?? client.contact_name}</div>
            <div style={{ font: "400 12.5px Inter", color: "#635B55" }}>{client.contact_name} · {client.mobile}</div>
            <Link href={`/clients/${client.id}`} style={{ font: "500 12px Inter", color: "#836536" }}>View client →</Link>
          </>
        ) : <span style={{ color: "#635B55" }}>—</span>}
      </Section>

      <Section title="Shoot">
        {editing ? (
          <EditForm booking={booking} allSets={allSets} occupiedSetIds={occupiedSetIds} onDone={() => { setEditing(false); router.refresh(); }} />
        ) : (
          <>
            <div style={{ font: "500 13px Inter", color: "#2A2120" }}>{fmtDateIST(booking.starts_at)}</div>
            <div style={{ font: "400 13px Inter", color: "#635B55" }}>{fmtTimeIST(booking.starts_at)} – {fmtTimeIST(booking.ends_at)} · call {booking.call_minutes} min before</div>
            <div style={{ font: "400 13px Inter", color: "#635B55", marginTop: 4 }}>{SHOOT_TYPE_LABEL[booking.shoot_type] ?? booking.shoot_type} · {occupiedSetNames.join(", ") || "no sets"}</div>
            {booking.notes ? <div style={{ font: "400 12.5px Inter", color: "#635B55", marginTop: 6 }}>Note: {booking.notes}</div> : null}
            {canEdit && isLive ? <button onClick={() => setEditing(true)} style={{ ...btnSecondary, marginTop: 10 }}>Reschedule</button> : null}
          </>
        )}
      </Section>

      <Section title="Shoot brief">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, font: "400 13px Inter", color: "#2A2120" }}>
          <div>Green room: <strong>{booking.green_room ? "Yes" : "No"}</strong></div>
          <div>Electricity: <strong>{booking.electricity_needed ? "Yes" : "No"}</strong>{booking.electricity_notes ? ` — ${booking.electricity_notes}` : ""}</div>
          <div>Crew size: <strong>{booking.crew_size ?? "—"}</strong></div>
          <div>People on set: <strong>{booking.people_on_set ?? "—"}</strong></div>
        </div>
        {booking.equipment_notes ? <div style={{ font: "400 12.5px Inter", color: "#635B55", marginTop: 8 }}>Equipment: {booking.equipment_notes}</div> : null}
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 8, font: "400 12.5px Inter", color: "#635B55" }}>
          {booking.food_on_set ? <span>Food on set</span> : null}
          {booking.smoke_haze ? <span>Smoke or haze</span> : null}
          {booking.live_animals ? <span>Live animals</span> : null}
          {booking.alcohol ? <span>Alcohol</span> : null}
          {!booking.food_on_set && !booking.smoke_haze && !booking.live_animals && !booking.alcohol ? <span>No special needs noted</span> : null}
        </div>
      </Section>

      <LiveShootSection booking={booking} canEdit={canEdit} canManage={canManage} addOns={addOns} />

      <PricingSection snapshot={booking.pricing_snapshot} />

      <Section title="Invoices">
        {documents.length > 0 ? (
          <div style={{ display: "grid", gap: 6 }}>
            {documents.map((d) => (
              <Link key={d.id} href={`/invoices/${d.id}`} style={{ display: "flex", justifyContent: "space-between", padding: "8px 10px", border: "1px solid #DDD9D0", borderRadius: 8, textDecoration: "none", color: "inherit", font: "400 13px Inter" }}>
                <span>{DOC_TYPE_LABEL[d.doc_type] ?? d.doc_type}{d.doc_number ? <code style={{ marginLeft: 8 }}>{d.doc_number}</code> : <span style={{ marginLeft: 8, color: "#8A4B12" }}>(draft)</span>}</span>
                <span style={{ fontWeight: 600 }}>{formatINR(d.total_paise)}</span>
              </Link>
            ))}
          </div>
        ) : <span style={{ color: "#635B55", font: "400 13px Inter" }}>No invoices yet.</span>}
        {canManage ? (
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            {!documents.some((d) => d.doc_type === "proforma") ? <button disabled={pending} onClick={() => createDraft("advance")} style={btnSecondary}>Create advance invoice draft</button> : null}
            {!documents.some((d) => d.doc_type === "tax_invoice") ? <button disabled={pending} onClick={() => createDraft("final")} style={btnSecondary}>Create final invoice draft</button> : null}
          </div>
        ) : null}
      </Section>

      <Section title="Contract">
        {contract ? (
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <Link href={`/contracts/${contract.id}`} style={{ font: "600 13px Inter", color: "#2A2120", textDecoration: "none" }}><code>{contract.contract_no}</code></Link>
            <span style={{ display: "inline-flex", alignItems: "center", height: 20, padding: "0 8px", borderRadius: 999, background: CONTRACT_STATUS_COLOR[contract.status]?.bg, color: CONTRACT_STATUS_COLOR[contract.status]?.ink, font: "600 11px Inter" }}>{contract.status}</span>
            {contract.signed_at ? <span style={{ font: "400 12px Inter", color: "#635B55" }}>Signed by {contract.signed_by_name} on {fmtDateIST(contract.signed_at)}</span> : null}
            <Link href={`/contracts/${contract.id}`} style={{ font: "600 12px Inter", color: "#836536" }}>Open →</Link>
          </div>
        ) : (
          <>
            <span style={{ color: "#635B55", font: "400 13px Inter" }}>No contract yet.</span>
            {canManage ? <button disabled={pending} onClick={() => createDraft("contract")} style={{ ...btnSecondary, marginLeft: 10 }}>Create contract draft</button> : null}
          </>
        )}
      </Section>

      <PermitsSection bookingId={booking.id} permits={permits} canUpdate={canUpdatePermits} canCreate={canCreatePermits} permitTypes={permitTypes}
        onEnsureChecklist={() => createDraft("permits")} ensurePending={pending} />

      {isLive ? (
        <Section title="Actions">
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {booking.status === "enquiry" ? <button disabled={pending} onClick={() => doStatus("tentative")} style={btnSecondary}>Mark Tentative</button> : null}
            {["enquiry", "tentative"].includes(booking.status) && canManage ? <button disabled={pending} onClick={() => doStatus("confirmed")} style={btnPrimary}>Confirm</button> : null}
            {booking.status === "confirmed" ? <button disabled={pending} onClick={() => doStatus("shoot_completed")} style={btnSecondary}>Mark Shoot Completed</button> : null}
            {canManage ? (
              cancelling ? (
                <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for cancelling (required)"
                    style={{ height: 34, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, fontSize: 13, minWidth: 220 }} />
                  <button disabled={pending || !reason.trim()} onClick={() => doStatus("cancelled", reason)} style={{ ...btnSecondary, borderColor: "#8A2A20", color: "#8A2A20" }}>Confirm cancel</button>
                  <button onClick={() => setCancelling(false)} style={btnSecondary}>Back</button>
                </span>
              ) : (
                <button disabled={pending} onClick={() => setCancelling(true)} style={{ ...btnSecondary, borderColor: "#8A2A20", color: "#8A2A20" }}>Cancel booking</button>
              )
            ) : null}
            <Link href={`/bookings/${booking.id}/shoot-sheet`} style={btnSecondary as React.CSSProperties}>Shoot sheet →</Link>
          </div>
          {!canManage ? <p style={{ font: "400 11.5px Inter", color: "#635B55", marginTop: 8 }}>Confirming or cancelling needs a Studio Manager or Super Admin.</p> : null}
        </Section>
      ) : (
        <Link href={`/bookings/${booking.id}/shoot-sheet`} style={{ ...btnSecondary, display: "inline-block" } as React.CSSProperties}>Shoot sheet →</Link>
      )}

      {msg ? <div style={{ marginTop: 10 }}><Msg ok={msg.ok}>{msg.text}</Msg></div> : null}
    </div>
  );
}

function EditForm({ booking, allSets, occupiedSetIds, onDone }: {
  booking: Booking; allSets: { id: number; name: string }[]; occupiedSetIds: number[]; onDone: () => void;
}) {
  const d = new Date(booking.starts_at);
  const localDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const localStart = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  const localEnd = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(booking.ends_at));

  const [date, setDate] = useState(localDate);
  const [start, setStart] = useState(localStart);
  const [end, setEnd] = useState(localEnd);
  const [call, setCall] = useState(booking.call_minutes);
  const [setIds, setSetIds] = useState<number[]>(occupiedSetIds);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function toggle(id: number) {
    setSetIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (setIds.length === 0) return setError("Pick at least one set");
    setPending(true);
    const r = await updateBookingSets(booking.id, date, start, end, call, setIds);
    setPending(false);
    if (r.error) return setError(r.error);
    onDone();
  }

  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={inputStyle} />
        <input type="time" value={start} onChange={(e) => setStart(e.target.value)} style={inputStyle} />
        <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} style={inputStyle} />
      </div>
      <label style={{ display: "grid", gap: 4, font: "600 11.5px Inter" }}>Call minutes
        <input type="number" value={call} onChange={(e) => setCall(Number(e.target.value))} min={0} step={5} style={{ ...inputStyle, width: 100 }} />
      </label>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        {allSets.map((s) => (
          <label key={s.id} style={{ display: "flex", alignItems: "center", gap: 6, font: "400 12.5px Inter" }}>
            <input type="checkbox" checked={setIds.includes(s.id)} onChange={() => toggle(s.id)} /> {s.name}
          </label>
        ))}
      </div>
      {error ? <Msg ok={false}>{error}</Msg> : null}
      <div style={{ display: "flex", gap: 8 }}>
        <button type="submit" disabled={pending} style={btnPrimary}>{pending ? "Checking…" : "Save"}</button>
        <button type="button" onClick={onDone} style={btnSecondary}>Cancel</button>
      </div>
    </form>
  );
}

function PermitsSection({ bookingId, permits, canUpdate, canCreate, permitTypes, onEnsureChecklist, ensurePending }: {
  bookingId: number; permits: PermitRow[]; canUpdate: boolean; canCreate: boolean; permitTypes: string[];
  onEnsureChecklist: () => void; ensurePending: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [addingType, setAddingType] = useState("");

  const received = permits.filter((p) => p.status === "received").length;
  const allClient = permits.length > 0 && permits.every((p) => p.responsible === "client");
  const summary = permits.length > 0
    ? `${allClient ? "Client" : "Mixed"} responsible, ${received} of ${permits.length} received`
    : "No permit checklist for this booking.";

  function save(permitId: number, formData: FormData) {
    setMsg(null);
    startTransition(async () => {
      const r = await updatePermit(permitId, formData);
      if (r.error) setMsg(r.error); else router.refresh();
    });
  }
  function addLine() {
    if (!addingType) return;
    startTransition(async () => {
      const r = await addPermitLine(bookingId, addingType);
      if (r.error) setMsg(r.error); else { setAddingType(""); router.refresh(); }
    });
  }
  function onUploaded(permitId: number, path: string) {
    startTransition(async () => {
      const r = await attachPermitDocument(permitId, path);
      if (r.error) setMsg(r.error); else router.refresh();
    });
  }

  return (
    <Section title="Permits">
      <div style={{ font: "600 13px Inter", color: "#2A2120", marginBottom: 10 }}>{summary}</div>
      {msg ? <Msg ok={false}>{msg}</Msg> : null}
      {permits.length === 0 && canCreate ? (
        <button disabled={ensurePending} onClick={onEnsureChecklist} style={btnSecondary}>Create permit checklist</button>
      ) : null}
      <div style={{ display: "grid", gap: 8 }}>
        {permits.map((p) => (
          <form key={p.id} action={(fd) => save(p.id, fd)} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", padding: "8px 10px", border: "1px solid #DDD9D0", borderRadius: 8 }}>
            <span style={{ minWidth: 180, font: "500 12.5px Inter" }}>{p.permit_type}</span>
            <select name="needed" defaultValue={p.needed} disabled={!canUpdate} style={inputStyleSmall}>
              <option value="yes">Needed</option><option value="no">Not needed</option><option value="tbc">To be confirmed</option>
            </select>
            <select name="responsible" defaultValue={p.responsible} disabled={!canUpdate} style={inputStyleSmall}>
              <option value="client">Client</option><option value="studio">Studio</option>
            </select>
            <select name="status" defaultValue={p.status} disabled={!canUpdate} style={inputStyleSmall}>
              {Object.entries(PERMIT_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <input name="reference_no" defaultValue={p.reference_no ?? ""} placeholder="Reference #" disabled={!canUpdate} style={{ ...inputStyleSmall, width: 110 }} />
            <input name="valid_till" type="date" defaultValue={p.valid_till ?? ""} disabled={!canUpdate} style={inputStyleSmall} />
            <input name="note" defaultValue={p.note ?? ""} placeholder="Note" disabled={!canUpdate} style={{ ...inputStyleSmall, width: 120 }} />
            {canUpdate ? <button type="submit" disabled={pending} style={btnSecondary}>Save</button> : null}
            {p.document_path ? <ViewFileLink bucket="permits" path={p.document_path} /> : null}
            {canUpdate ? <FileUploadButton bucket="permits" path={`${bookingId}/${p.id}`} label={p.document_path ? "Replace copy" : "Upload copy"} onUploaded={(path) => onUploaded(p.id, path)} /> : null}
          </form>
        ))}
      </div>
      {canCreate && permits.length > 0 ? (
        <div style={{ display: "flex", gap: 8, marginTop: 10, alignItems: "center" }}>
          <select value={addingType} onChange={(e) => setAddingType(e.target.value)} style={inputStyleSmall}>
            <option value="">Add permit type…</option>
            {permitTypes.filter((t) => !permits.some((p) => p.permit_type === t)).map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <button disabled={!addingType || pending} onClick={addLine} style={btnSecondary}>Add</button>
        </div>
      ) : null}
    </Section>
  );
}

/** PRD §7 Live Shoot screen. TM-01's automatic start (private.auto_start_shoots, every minute)
 * usually gets here first — Start Shoot is the manual fallback. Colour follows the parking-meter
 * framing: green while inside the booked slot, amber in the last 30 minutes, red once overtime
 * begins. End Shoot's extras feed straight into the final invoice draft the same transition
 * already auto-creates (ensureFinalInvoiceDraft), via the existing reasoned line-edit path. */
function LiveShootSection({ booking, canEdit, canManage, addOns }: {
  booking: Booking; canEdit: boolean; canManage: boolean; addOns: AddOn[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [showExtras, setShowExtras] = useState(false);
  const [extras, setExtras] = useState<Record<number, number>>({});
  const [correcting, setCorrecting] = useState<"start" | "end" | null>(null);
  const [correctionTime, setCorrectionTime] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");

  useEffect(() => {
    if (booking.status !== "in_progress") return;
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, [booking.status]);

  if (!["confirmed", "in_progress", "shoot_completed", "payment_completed"].includes(booking.status)) return null;

  function doStart() {
    startTransition(async () => {
      const r = await startShoot(booking.id);
      if (r.error) setMsg({ text: r.error, ok: false }); else { setMsg(null); router.refresh(); }
    });
  }
  function confirmEndShoot() {
    let extraPaise = 0;
    const noteParts: string[] = [];
    for (const a of addOns) {
      const v = extras[a.id];
      if (!v) continue;
      if (a.at_actuals) { extraPaise += Math.round(v * 100); noteParts.push(`${a.name}: ${formatINR(Math.round(v * 100))}`); }
      else { extraPaise += v * a.rate_paise; noteParts.push(`${a.name} × ${v} ${a.unit}`); }
    }
    startTransition(async () => {
      const r = await endShoot(booking.id, extraPaise, noteParts.join("; "));
      if (r.error) setMsg({ text: r.error, ok: false }); else { setMsg(null); setShowExtras(false); setExtras({}); router.refresh(); }
    });
  }
  function submitCorrection() {
    if (!correcting || !correctionTime || !correctionReason.trim()) return;
    startTransition(async () => {
      const r = await correctShootTime(booking.id, correcting, new Date(correctionTime).toISOString(), correctionReason);
      if (r.error) setMsg({ text: r.error, ok: false }); else { setMsg(null); setCorrecting(null); setCorrectionReason(""); router.refresh(); }
    });
  }

  const endsAtMs = new Date(booking.ends_at).getTime();
  const remainingMs = endsAtMs - now.getTime();
  const liveColor = remainingMs > 30 * 60 * 1000 ? { bg: "#D6ECDF", ink: "#1B5E3B" }
    : remainingMs > 0 ? { bg: "#FDF4D4", ink: "#8A4B12" }
    : { bg: "#F9E3DF", ink: "#8A2A20" };

  return (
    <Section title="Live shoot">
      {booking.status === "confirmed" ? (
        <>
          <div style={{ font: "400 13px Inter", color: "#635B55", marginBottom: 10 }}>
            Not started yet — starts automatically at call time ({fmtTimeIST(new Date(new Date(booking.starts_at).getTime() - booking.call_minutes * 60000).toISOString())}), or start it now.
          </div>
          {canEdit ? <button disabled={pending} onClick={doStart} style={btnPrimary}>Start Shoot</button> : null}
        </>
      ) : null}

      {booking.status === "in_progress" ? (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
            <span style={{ display: "inline-flex", alignItems: "center", height: 26, padding: "0 12px", borderRadius: 999, background: liveColor.bg, color: liveColor.ink, font: "600 13px Inter" }}>
              {remainingMs > 0 ? `${formatDuration(remainingMs)} left in slot` : `${formatDuration(-remainingMs)} over`}
            </span>
            {booking.timer_started_at ? <span style={{ font: "400 12.5px Inter", color: "#635B55" }}>Running {formatDuration(now.getTime() - new Date(booking.timer_started_at).getTime())}</span> : null}
          </div>
          {!showExtras ? (
            canEdit ? <button disabled={pending} onClick={() => setShowExtras(true)} style={btnSecondary}>End Shoot</button> : null
          ) : (
            <div style={{ border: "1px solid #DDD9D0", borderRadius: 8, padding: 12 }}>
              <div style={{ font: "600 12.5px Inter", color: "#2A2120", marginBottom: 8 }}>Were any extra items used?</div>
              <div style={{ display: "grid", gap: 8 }}>
                {addOns.map((a) => (
                  <label key={a.id} style={{ display: "flex", alignItems: "center", gap: 8, font: "400 12.5px Inter" }}>
                    <span style={{ minWidth: 160 }}>{a.name}{a.at_actuals ? " (at actuals)" : ` (${formatINR(a.rate_paise)}/${a.unit})`}</span>
                    {a.at_actuals ? (
                      <input type="number" min={0} step={1} placeholder="₹ amount" value={extras[a.id] ?? ""} onChange={(e) => setExtras((x) => ({ ...x, [a.id]: Number(e.target.value) }))} style={{ ...inputStyleSmall, width: 100 }} />
                    ) : (
                      <input type="number" min={0} step={1} placeholder="qty" value={extras[a.id] ?? ""} onChange={(e) => setExtras((x) => ({ ...x, [a.id]: Number(e.target.value) }))} style={{ ...inputStyleSmall, width: 80 }} />
                    )}
                  </label>
                ))}
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <button disabled={pending} onClick={confirmEndShoot} style={btnPrimary}>Confirm End Shoot</button>
                <button disabled={pending} onClick={() => { setShowExtras(false); setExtras({}); }} style={btnSecondary}>Back</button>
              </div>
            </div>
          )}
        </>
      ) : null}

      {booking.timer_started_at && ["shoot_completed", "payment_completed"].includes(booking.status) ? (
        <div style={{ font: "400 13px Inter", color: "#2A2120" }}>
          Started {fmtDateTimeIST(booking.timer_started_at)}{booking.timer_ended_at ? <> · Ended {fmtDateTimeIST(booking.timer_ended_at)}</> : null}
          {booking.timer_ended_at && new Date(booking.timer_ended_at).getTime() > endsAtMs
            ? <span style={{ color: "#8A4B12", marginLeft: 8 }}>({formatDuration(new Date(booking.timer_ended_at).getTime() - endsAtMs)} overtime)</span>
            : null}
        </div>
      ) : null}

      {canManage && booking.timer_started_at ? (
        correcting ? (
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 10 }}>
            <input type="datetime-local" value={correctionTime} onChange={(e) => setCorrectionTime(e.target.value)} style={inputStyleSmall} />
            <input placeholder="Reason (required)" value={correctionReason} onChange={(e) => setCorrectionReason(e.target.value)} style={{ ...inputStyleSmall, width: 220 }} />
            <button disabled={pending || !correctionTime || !correctionReason.trim()} onClick={submitCorrection} style={btnSecondary}>Save correction</button>
            <button onClick={() => setCorrecting(null)} style={btnSecondary}>Cancel</button>
          </div>
        ) : (
          <div style={{ marginTop: 10, display: "flex", gap: 10 }}>
            <button onClick={() => setCorrecting("start")} style={{ ...btnSecondary, height: 28, font: "500 11.5px Inter" }}>Correct start time</button>
            {booking.timer_ended_at ? <button onClick={() => setCorrecting("end")} style={{ ...btnSecondary, height: 28, font: "500 11.5px Inter" }}>Correct end time</button> : null}
          </div>
        )
      ) : null}

      {msg ? <div style={{ marginTop: 10 }}><Msg ok={msg.ok}>{msg.text}</Msg></div> : null}
    </Section>
  );
}

function formatDuration(ms: number): string {
  const totalMinutes = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function PricingSection({ snapshot }: { snapshot: Record<string, unknown> | null }) {
  if (!snapshot) return (
    <Section title="Pricing"><span style={{ color: "#635B55", font: "400 13px Inter" }}>No pricing recorded for this booking.</span></Section>
  );
  const s = snapshot as {
    package_charge_paise: number; add_ons: { name: string; quantity: number; amountPaise: number; atActuals: boolean }[];
    addons_total_paise: number; discount_label: string | null; discount_paise: number;
    taxable_paise: number; gst: { mode: string; cgst: number; sgst: number; igst: number };
    total_paise: number; advance_paise: number; overtime_paise: number;
  };
  return (
    <Section title="Pricing">
      <div style={{ display: "grid", gap: 4, font: "400 13px Inter", color: "#2A2120" }}>
        <Row label="Package charge" value={formatINR(s.package_charge_paise)} />
        {(s.add_ons ?? []).filter((a) => !a.atActuals).map((a, i) => <Row key={i} label={`${a.name} × ${a.quantity}`} value={formatINR(a.amountPaise)} />)}
        {(s.add_ons ?? []).filter((a) => a.atActuals).map((a, i) => <Row key={`a${i}`} label={a.name} value="At actuals" />)}
        {s.discount_paise > 0 ? <Row label={`Discount — ${s.discount_label}`} value={`−${formatINR(s.discount_paise)}`} /> : null}
        {s.overtime_paise > 0 ? <Row label="Overtime" value={formatINR(s.overtime_paise)} /> : null}
        <Row label="Taxable value" value={formatINR(s.taxable_paise)} strong />
        {s.gst.mode === "intra" ? (
          <>
            <Row label="CGST" value={formatINR(s.gst.cgst)} />
            <Row label="SGST" value={formatINR(s.gst.sgst)} />
          </>
        ) : <Row label="IGST" value={formatINR(s.gst.igst)} />}
        <Row label="Total" value={formatINR(s.total_paise)} strong />
        <Row label="Advance (50%)" value={formatINR(s.advance_paise)} strong />
      </div>
    </Section>
  );
}
function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", font: strong ? "600 13px Inter" : "400 13px Inter" }}>
      <span>{label}</span><span>{value}</span>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, marginBottom: 14, background: "#FFFFFF" }}>
      <h2 style={{ font: "600 13px Inter", color: "#635B55", textTransform: "uppercase", letterSpacing: "0.03em", margin: "0 0 8px" }}>{title}</h2>
      {children}
    </section>
  );
}
function Banner({ tone, children }: { tone: "warn" | "danger"; children: React.ReactNode }) {
  const colors = tone === "danger" ? { bg: "#F9E3DF", ink: "#8A2A20" } : { bg: "#FDF4D4", ink: "#8A4B12" };
  return <div style={{ padding: "10px 14px", borderRadius: 8, background: colors.bg, color: colors.ink, font: "400 12.5px Inter", marginBottom: 14 }}>{children}</div>;
}
function Msg({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return <p role={ok ? undefined : "alert"} style={{ font: "500 12.5px Inter", color: ok ? "#1B5E3B" : "#8A2A20", margin: 0 }}>{children}</p>;
}

const inputStyle: React.CSSProperties = { height: 34, fontSize: 13, padding: "0 8px", border: "1px solid #756A63", borderRadius: 6 };
const inputStyleSmall: React.CSSProperties = { height: 30, fontSize: 12.5, padding: "0 6px", border: "1px solid #756A63", borderRadius: 6 };
const btnPrimary: React.CSSProperties = { height: 34, padding: "0 14px", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 12.5px Inter", cursor: "pointer" };
const btnSecondary: React.CSSProperties = { height: 34, padding: "0 14px", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 12.5px Inter", cursor: "pointer", textDecoration: "none", display: "inline-flex", alignItems: "center" };
