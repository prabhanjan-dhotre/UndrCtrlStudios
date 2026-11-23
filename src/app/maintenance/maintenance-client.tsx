"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { reportTicket, checkBlockClashes } from "./actions";
import { fmtDateIST } from "@/lib/booking-ui";

const STATUS_LABEL: Record<string, string> = { reported: "Reported", assigned: "Assigned", in_progress: "In Progress", resolved: "Resolved", closed: "Closed" };
const STATUS_COLOR: Record<string, { bg: string; ink: string }> = {
  reported: { bg: "#EFEDE8", ink: "#635B55" }, assigned: { bg: "#D3E4FA", ink: "#144A8F" },
  in_progress: { bg: "#F7E3C9", ink: "#8A4B12" }, resolved: { bg: "#D6ECDF", ink: "#1B5E3B" }, closed: { bg: "#D6ECDF", ink: "#1B5E3B" },
};
const PRIORITY_LABEL: Record<string, string> = { low: "Low", normal: "Normal", urgent: "Urgent", blocks_studio: "Blocks Studio" };

type TicketRow = { id: number; ticket_no: string; title: string; status: string; priority: string; trigger: string; created_at: string; assetName: string | null; vendorName: string | null };
type AssetOpt = { id: number; asset_tag: string; name: string };
type SetOpt = { id: number; name: string };

export function MaintenanceClient({ initialTickets, assets, sets }: { initialTickets: TicketRow[]; assets: AssetOpt[]; sets: SetOpt[] }) {
  const [showForm, setShowForm] = useState(false);
  const [statusFilter, setStatusFilter] = useState("open");

  const filtered = initialTickets.filter((t) => statusFilter === "all" ? true : statusFilter === "open" ? t.status !== "closed" : t.status === statusFilter);

  return (
    <main style={{ padding: 16, maxWidth: 1000, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/home" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Home</Link>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "10px 0 16px", flexWrap: "wrap", gap: 10 }}>
        <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: 0 }}>Maintenance</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/maintenance/vendors" style={btnSecondary as React.CSSProperties}>Vendors →</Link>
          <button onClick={() => setShowForm((v) => !v)} style={btnPrimary}>{showForm ? "Close" : "Report ticket"}</button>
        </div>
      </div>

      {showForm ? <ReportForm assets={assets} sets={sets} onDone={() => setShowForm(false)} /> : null}

      <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ height: 36, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, fontSize: 13, marginBottom: 14 }}>
        <option value="open">Open (not closed)</option>
        <option value="all">All</option>
        {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>

      <div style={{ border: "1px solid #DDD9D0", borderRadius: 10, overflow: "hidden", background: "#FFFFFF" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead><tr style={{ background: "#EFEDE8", textAlign: "left" }}>{["Ticket", "Title", "Asset", "Priority", "Vendor", "Status", "Reported"].map((h) => <th key={h} style={thStyle}>{h}</th>)}</tr></thead>
          <tbody>
            {filtered.map((t) => (
              <tr key={t.id} style={{ borderTop: "1px solid #DDD9D0" }}>
                <td style={tdStyle}><Link href={`/maintenance/${t.id}`} style={{ color: "#2A2120", fontWeight: 600, textDecoration: "none" }}><code>{t.ticket_no}</code></Link></td>
                <td style={tdStyle}>{t.title}</td>
                <td style={tdStyle}>{t.assetName ?? "—"}</td>
                <td style={tdStyle}>{PRIORITY_LABEL[t.priority] ?? t.priority}</td>
                <td style={tdStyle}>{t.vendorName ?? "—"}</td>
                <td style={tdStyle}><span style={{ display: "inline-flex", alignItems: "center", height: 20, padding: "0 8px", borderRadius: 999, background: STATUS_COLOR[t.status]?.bg, color: STATUS_COLOR[t.status]?.ink, font: "600 11px Inter" }}>{STATUS_LABEL[t.status] ?? t.status}</span></td>
                <td style={tdStyle}>{fmtDateIST(t.created_at)}</td>
              </tr>
            ))}
            {filtered.length === 0 ? <tr><td colSpan={7} style={{ padding: 16, color: "#635B55", textAlign: "center" }}>No tickets.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </main>
  );
}

function ReportForm({ assets, sets, onDone }: { assets: AssetOpt[]; sets: SetOpt[]; onDone: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [priority, setPriority] = useState("normal");
  const [blockSetIds, setBlockSetIds] = useState<number[]>([]);
  const [blockDate, setBlockDate] = useState("");
  const [blockStart, setBlockStart] = useState("");
  const [blockEnd, setBlockEnd] = useState("");
  const [clashes, setClashes] = useState<{ booking: { id: number; booking_no: string; status: string; clients: { company_name: string | null; contact_name: string } | null } }[] | null>(null);
  const [checkingClashes, setCheckingClashes] = useState(false);

  async function checkClashes() {
    if (blockSetIds.length === 0 || !blockDate || !blockStart || !blockEnd) return;
    setCheckingClashes(true);
    const startsAt = new Date(`${blockDate}T${blockStart}:00+05:30`).toISOString();
    const endsAt = new Date(`${blockDate}T${blockEnd}:00+05:30`).toISOString();
    const result = await checkBlockClashes(blockSetIds, startsAt, endsAt);
    setClashes(result);
    setCheckingClashes(false);
  }

  function toggleSet(id: number) {
    setBlockSetIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
    setClashes(null);
  }

  function submit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const r = await reportTicket(formData);
      if (r.error) setError(r.error);
      else { onDone(); router.refresh(); }
    });
  }

  return (
    <form action={submit} style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, marginBottom: 14, background: "#fff", display: "grid", gap: 10 }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Field label="Title" name="title" required />
        <label style={labelStyle}>Asset (optional)
          <select name="asset_id" style={inputStyle}>
            <option value="">—</option>
            {assets.map((a) => <option key={a.id} value={a.id}>{a.asset_tag} — {a.name}</option>)}
          </select>
        </label>
        <label style={labelStyle}>Priority
          <select name="priority" value={priority} onChange={(e) => setPriority(e.target.value)} style={inputStyle}>
            <option value="low">Low</option><option value="normal">Normal</option><option value="urgent">Urgent</option><option value="blocks_studio">Blocks Studio</option>
          </select>
        </label>
        <label style={labelStyle}>Trigger
          <select name="trigger" defaultValue="staff_report" style={inputStyle}>
            <option value="staff_report">Staff report</option><option value="breakdown">Breakdown</option>
            <option value="scheduled_service">Scheduled service</option><option value="damage_during_booking">Damage during booking</option>
          </select>
        </label>
      </div>
      <label style={labelStyle}>Description<textarea name="description" rows={2} style={{ ...inputStyle, height: "auto", padding: 8 }} /></label>

      {priority === "blocks_studio" ? (
        <fieldset style={{ border: "1px solid #DDD9D0", borderRadius: 8, padding: 12 }}>
          <legend style={{ font: "600 12px Inter", padding: "0 6px" }}>Calendar block for the repair period</legend>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 8 }}>
            <input type="date" value={blockDate} onChange={(e) => { setBlockDate(e.target.value); setClashes(null); }} name="block_date" style={inputStyle} />
            <input type="time" value={blockStart} onChange={(e) => { setBlockStart(e.target.value); setClashes(null); }} name="block_start" style={inputStyle} />
            <input type="time" value={blockEnd} onChange={(e) => { setBlockEnd(e.target.value); setClashes(null); }} name="block_end" style={inputStyle} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 8 }}>
            {sets.map((s) => <label key={s.id} style={{ display: "flex", alignItems: "center", gap: 6, font: "400 13px Inter" }}><input type="checkbox" name="block_set_ids" value={s.id} checked={blockSetIds.includes(s.id)} onChange={() => toggleSet(s.id)} /> {s.name}</label>)}
          </div>
          <button type="button" disabled={checkingClashes} onClick={checkClashes} style={btnSecondary}>{checkingClashes ? "Checking…" : "Check for clashing bookings"}</button>
          {clashes ? (
            clashes.length > 0 ? (
              <div style={{ marginTop: 8, padding: 10, background: "#FCF3F2", border: "1px solid #F3D9D5", borderRadius: 8 }}>
                <p style={{ font: "600 12px Inter", color: "#8A2A20", margin: "0 0 6px" }}>{clashes.length} booking(s) overlap this window:</p>
                {clashes.map((c) => <div key={c.booking.id} style={{ font: "400 12.5px Inter", color: "#8A2A20" }}>{c.booking.booking_no} — {c.booking.clients?.company_name ?? c.booking.clients?.contact_name} ({c.booking.status})</div>)}
              </div>
            ) : <p style={{ font: "500 12px Inter", color: "#1B5E3B", marginTop: 8 }}>No clashing bookings found.</p>
          ) : null}
        </fieldset>
      ) : null}

      {error ? <p role="alert" style={{ font: "500 12.5px Inter", color: "#8A2A20", margin: 0 }}>{error}</p> : null}
      <div><button type="submit" disabled={pending} style={btnPrimary}>{pending ? "Saving…" : "Report ticket"}</button></div>
    </form>
  );
}

function Field({ label, name, required }: { label: string; name: string; required?: boolean }) {
  return <label style={labelStyle}>{label}<input name={name} required={required} style={inputStyle} /></label>;
}

const labelStyle: React.CSSProperties = { display: "grid", gap: 6, font: "600 12px Inter" };
const inputStyle: React.CSSProperties = { height: 36, fontSize: 14, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, background: "#fff" };
const thStyle: React.CSSProperties = { padding: "10px 12px", font: "600 11.5px Inter", color: "#635B55", textTransform: "uppercase" };
const tdStyle: React.CSSProperties = { padding: "10px 12px", verticalAlign: "top" };
const btnPrimary: React.CSSProperties = { height: 36, padding: "0 16px", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 13px Inter", cursor: "pointer" };
const btnSecondary: React.CSSProperties = { height: 36, padding: "0 16px", display: "inline-flex", alignItems: "center", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 13px Inter", cursor: "pointer", textDecoration: "none" };
