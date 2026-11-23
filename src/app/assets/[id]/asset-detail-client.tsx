"use client";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { updateAsset, deactivateAsset, attachAssetPhoto, attachAssetBill, type AssetFormState } from "../actions";
import { FileUploadButton, ViewFileLink } from "@/components/file-upload-button";
import { formatINR } from "@/lib/money";
import { fmtDateIST } from "@/lib/booking-ui";

const CONDITION_LABEL: Record<string, string> = {
  new: "New", good: "Good", fair: "Fair", needs_repair: "Needs repair", out_of_service: "Out of service", disposed: "Disposed",
};
const TICKET_STATUS_COLOR: Record<string, { bg: string; ink: string }> = {
  reported: { bg: "#EFEDE8", ink: "#635B55" }, assigned: { bg: "#D3E4FA", ink: "#144A8F" },
  in_progress: { bg: "#F7E3C9", ink: "#8A4B12" }, resolved: { bg: "#D6ECDF", ink: "#1B5E3B" }, closed: { bg: "#D6ECDF", ink: "#1B5E3B" },
};

type Asset = {
  id: number; asset_tag: string; name: string; category: string; tracking_mode: string; quantity: number;
  location: string | null; purchase_date: string | null; purchase_value_paise: number | null; vendor: string | null;
  purchase_bill_path: string | null; warranty_end: string | null; serial_number: string | null; condition: string;
  photo_path: string | null; next_service_due: string | null; notes: string | null; active: boolean;
};
type TicketRow = { id: number; ticket_no: string; title: string; status: string; priority: string; final_cost_paise: number | null; created_at: string };

export function AssetDetailClient({ asset, tickets, canEdit }: { asset: Asset; tickets: TicketRow[]; canEdit: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const totalRepairSpend = tickets.reduce((s, t) => s + (t.final_cost_paise ?? 0), 0);

  async function toggleActive() {
    const r = await deactivateAsset(asset.id, !asset.active);
    if (r.error) setMsg(r.error); else router.refresh();
  }
  async function onPhoto(path: string) {
    const r = await attachAssetPhoto(asset.id, path);
    if (r.error) setMsg(r.error); else router.refresh();
  }
  async function onBill(path: string) {
    const r = await attachAssetBill(asset.id, path);
    if (r.error) setMsg(r.error); else router.refresh();
  }

  return (
    <main style={{ padding: 16, maxWidth: 720, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/assets" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Assets</Link>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "10px 0 16px", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: 0 }}><code>{asset.asset_tag}</code> {asset.name}</h1>
          <p style={{ font: "400 13px Inter", color: "#635B55", margin: "2px 0 0" }}>{asset.category}</p>
        </div>
        <span style={{ color: asset.active ? "#1B5E3B" : "#8A2A20", font: "600 12.5px Inter" }}>{asset.active ? "Active" : "Deactivated"}</span>
      </div>

      {msg ? <p role="alert" style={{ font: "500 12.5px Inter", color: "#8A2A20", marginBottom: 10 }}>{msg}</p> : null}

      <Section title="Details" right={canEdit && !editing ? <button onClick={() => setEditing(true)} style={btnSecondary}>Edit</button> : null}>
        {editing ? (
          <EditForm asset={asset} onSaved={() => { setEditing(false); router.refresh(); }} onCancel={() => setEditing(false)} />
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, font: "400 13px Inter", color: "#2A2120" }}>
            <Row label="Tracking" value={`${asset.tracking_mode} (qty ${asset.quantity})`} />
            <Row label="Location" value={asset.location ?? "—"} />
            <Row label="Condition" value={CONDITION_LABEL[asset.condition] ?? asset.condition} />
            <Row label="Purchase date" value={asset.purchase_date ? fmtDateIST(asset.purchase_date) : "—"} />
            <Row label="Purchase value" value={asset.purchase_value_paise ? formatINR(asset.purchase_value_paise) : "—"} />
            <Row label="Vendor" value={asset.vendor ?? "—"} />
            <Row label="Warranty end" value={asset.warranty_end ? fmtDateIST(asset.warranty_end) : "—"} />
            <Row label="Serial number" value={asset.serial_number ?? "—"} />
            <Row label="Next service due" value={asset.next_service_due ? fmtDateIST(asset.next_service_due) : "—"} />
            {asset.notes ? <div style={{ gridColumn: "1 / -1" }}><Row label="Notes" value={asset.notes} /></div> : null}
          </div>
        )}
        {canEdit ? <button onClick={toggleActive} style={{ ...btnSecondary, marginTop: 10, borderColor: asset.active ? "#8A2A20" : undefined, color: asset.active ? "#8A2A20" : undefined }}>{asset.active ? "Deactivate" : "Reactivate"}</button> : null}
      </Section>

      <Section title="Photo and purchase bill">
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
          <div>
            <div style={{ font: "600 11px Inter", color: "#635B55", textTransform: "uppercase", marginBottom: 6 }}>Photo</div>
            {asset.photo_path ? <ViewFileLink bucket="assets" path={asset.photo_path} label="View photo" /> : <span style={{ font: "400 12.5px Inter", color: "#635B55" }}>None</span>}
            {canEdit ? <div style={{ marginTop: 6 }}><FileUploadButton bucket="assets" path={`${asset.id}/photo`} label={asset.photo_path ? "Replace" : "Upload"} accept="image/*" onUploaded={onPhoto} /></div> : null}
          </div>
          <div>
            <div style={{ font: "600 11px Inter", color: "#635B55", textTransform: "uppercase", marginBottom: 6 }}>Purchase bill</div>
            {asset.purchase_bill_path ? <ViewFileLink bucket="assets" path={asset.purchase_bill_path} label="View bill" /> : <span style={{ font: "400 12.5px Inter", color: "#635B55" }}>None</span>}
            {canEdit ? <div style={{ marginTop: 6 }}><FileUploadButton bucket="assets" path={`${asset.id}/bill`} label={asset.purchase_bill_path ? "Replace" : "Upload"} onUploaded={onBill} /></div> : null}
          </div>
        </div>
      </Section>

      <Section title="Repair history">
        <Row label="Total repair spend" value={formatINR(totalRepairSpend)} strong />
        <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
          {tickets.map((t) => (
            <Link key={t.id} href={`/maintenance/${t.id}`} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", border: "1px solid #DDD9D0", borderRadius: 8, textDecoration: "none", color: "inherit", font: "400 13px Inter" }}>
              <code>{t.ticket_no}</code>
              <span style={{ flex: 1 }}>{t.title}</span>
              {t.final_cost_paise ? <span style={{ fontWeight: 600 }}>{formatINR(t.final_cost_paise)}</span> : null}
              <span style={{ display: "inline-flex", alignItems: "center", height: 20, padding: "0 8px", borderRadius: 999, background: TICKET_STATUS_COLOR[t.status]?.bg, color: TICKET_STATUS_COLOR[t.status]?.ink, font: "600 11px Inter" }}>{t.status}</span>
            </Link>
          ))}
          {tickets.length === 0 ? <p style={{ font: "400 13px Inter", color: "#635B55" }}>No tickets for this asset.</p> : null}
        </div>
      </Section>
    </main>
  );
}

const initialState: AssetFormState = {};

function EditForm({ asset, onSaved, onCancel }: { asset: Asset; onSaved: () => void; onCancel: () => void }) {
  const bound = async (_prev: AssetFormState, formData: FormData) => updateAsset(asset.id, formData);
  const [state, formAction, pending] = useActionState(bound, initialState);
  useEffect(() => { if (state.ok) onSaved(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [state.ok]);

  return (
    <form action={formAction} style={{ display: "grid", gap: 8 }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
        <Field label="Name" name="name" defaultValue={asset.name} required />
        <Field label="Category" name="category" defaultValue={asset.category} required />
        <label style={labelStyle}>Tracking
          <select name="tracking_mode" defaultValue={asset.tracking_mode} style={inputStyle}>
            <option value="individual">Individual</option><option value="group">Group</option>
          </select>
        </label>
        <Field label="Quantity" name="quantity" type="number" defaultValue={String(asset.quantity)} />
        <Field label="Location" name="location" defaultValue={asset.location ?? ""} />
        <label style={labelStyle}>Condition
          <select name="condition" defaultValue={asset.condition} style={inputStyle}>
            {Object.entries(CONDITION_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <Field label="Purchase date" name="purchase_date" type="date" defaultValue={asset.purchase_date ?? ""} />
        <Field label="Purchase value (₹)" name="purchase_value_rupees" type="number" defaultValue={asset.purchase_value_paise ? String(asset.purchase_value_paise / 100) : ""} />
        <Field label="Vendor" name="vendor" defaultValue={asset.vendor ?? ""} />
        <Field label="Warranty end" name="warranty_end" type="date" defaultValue={asset.warranty_end ?? ""} />
        <Field label="Serial number" name="serial_number" defaultValue={asset.serial_number ?? ""} />
        <Field label="Next service due" name="next_service_due" type="date" defaultValue={asset.next_service_due ?? ""} />
      </div>
      <Field label="Notes" name="notes" defaultValue={asset.notes ?? ""} />
      {state.error ? <p role="alert" style={{ font: "500 12.5px Inter", color: "#8A2A20", margin: 0 }}>{state.error}</p> : null}
      <div style={{ display: "flex", gap: 8 }}>
        <button type="submit" disabled={pending} style={btnPrimary}>{pending ? "Saving…" : "Save"}</button>
        <button type="button" onClick={onCancel} style={btnSecondary}>Cancel</button>
      </div>
    </form>
  );
}

function Field({ label, name, type = "text", defaultValue, required }: { label: string; name: string; type?: string; defaultValue?: string; required?: boolean }) {
  return <label style={labelStyle}>{label}<input name={name} type={type} defaultValue={defaultValue} required={required} style={inputStyle} /></label>;
}
function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return <div><span style={{ color: "#635B55", font: "600 11px Inter", textTransform: "uppercase" }}>{label}</span><div style={{ fontWeight: strong ? 700 : 400 }}>{value}</div></div>;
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

const labelStyle: React.CSSProperties = { display: "grid", gap: 6, font: "600 12px Inter" };
const inputStyle: React.CSSProperties = { height: 36, fontSize: 14, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, background: "#fff" };
const btnPrimary: React.CSSProperties = { height: 34, padding: "0 14px", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 12.5px Inter", cursor: "pointer" };
const btnSecondary: React.CSSProperties = { height: 34, padding: "0 14px", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 12.5px Inter", cursor: "pointer" };
