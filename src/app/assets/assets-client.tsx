"use client";
import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createAsset, type AssetFormState } from "./actions";

const CONDITION_LABEL: Record<string, string> = {
  new: "New", good: "Good", fair: "Fair", needs_repair: "Needs repair", out_of_service: "Out of service", disposed: "Disposed",
};
const CONDITION_COLOR: Record<string, { bg: string; ink: string }> = {
  new: { bg: "#D6ECDF", ink: "#1B5E3B" }, good: { bg: "#D6ECDF", ink: "#1B5E3B" }, fair: { bg: "#F7E3C9", ink: "#8A4B12" },
  needs_repair: { bg: "#F3D9D5", ink: "#8A2A20" }, out_of_service: { bg: "#F3D9D5", ink: "#8A2A20" }, disposed: { bg: "#EFEDE8", ink: "#635B55" },
};
const CATEGORIES = ["Lighting and modifiers", "Set construction", "Furniture", "Kitchen", "Appliances and utilities", "Other"];

type AssetRow = { id: number; asset_tag: string; name: string; category: string; tracking_mode: string; quantity: number; location: string | null; condition: string; warranty_end: string | null; active: boolean };

export function AssetsClient({ initialAssets, canCreate, warrantyDueSoon }: { initialAssets: AssetRow[]; canCreate: boolean; warrantyDueSoon: AssetRow[] }) {
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [conditionFilter, setConditionFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);

  const filtered = useMemo(() => initialAssets.filter((a) => {
    const q = query.trim().toLowerCase();
    const matchesQuery = !q || [a.name, a.asset_tag, a.location].some((v) => v?.toLowerCase().includes(q));
    return matchesQuery && (categoryFilter === "all" || a.category === categoryFilter) && (conditionFilter === "all" || a.condition === conditionFilter);
  }), [initialAssets, query, categoryFilter, conditionFilter]);

  return (
    <main style={{ padding: 16, maxWidth: 1000, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/home" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Home</Link>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "10px 0 16px", flexWrap: "wrap", gap: 10 }}>
        <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: 0 }}>Asset register</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <a href="/assets/export" style={btnSecondary as React.CSSProperties}>Export CSV</a>
          {canCreate ? <button onClick={() => setShowForm((v) => !v)} style={btnPrimary}>{showForm ? "Close" : "New asset"}</button> : null}
        </div>
      </div>

      {warrantyDueSoon.length > 0 ? (
        <section style={{ border: "1px solid #F7E3C9", borderRadius: 10, padding: 16, background: "#FEFAF0", marginBottom: 16 }}>
          <h2 style={{ font: "600 13px Inter", color: "#8A4B12", textTransform: "uppercase", letterSpacing: "0.03em", margin: "0 0 10px" }}>
            Warranty ending within 30 days ({warrantyDueSoon.length})
          </h2>
          <div style={{ display: "grid", gap: 6 }}>
            {warrantyDueSoon.map((a) => (
              <Link key={a.id} href={`/assets/${a.id}`} style={{ display: "flex", gap: 10, padding: "6px 10px", border: "1px solid #F7E3C9", borderRadius: 8, textDecoration: "none", color: "inherit", background: "#fff", font: "400 13px Inter" }}>
                <code>{a.asset_tag}</code><span style={{ flex: 1 }}>{a.name}</span><span style={{ color: "#8A4B12", fontWeight: 600 }}>{a.warranty_end}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {showForm ? <AssetForm onSaved={() => setShowForm(false)} /> : null}

      <div style={{ display: "flex", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, tag or location"
          style={{ flex: 1, minWidth: 200, height: 38, padding: "0 12px", border: "1px solid #756A63", borderRadius: 6, fontSize: 14 }} />
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} style={inputStyle}>
          <option value="all">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={conditionFilter} onChange={(e) => setConditionFilter(e.target.value)} style={inputStyle}>
          <option value="all">All conditions</option>
          {Object.entries(CONDITION_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      <div style={{ border: "1px solid #DDD9D0", borderRadius: 10, overflow: "hidden", background: "#FFFFFF" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead><tr style={{ background: "#EFEDE8", textAlign: "left" }}>{["Tag", "Name", "Category", "Qty", "Location", "Condition", "Status"].map((h) => <th key={h} style={thStyle}>{h}</th>)}</tr></thead>
          <tbody>
            {filtered.map((a) => (
              <tr key={a.id} style={{ borderTop: "1px solid #DDD9D0" }}>
                <td style={tdStyle}><Link href={`/assets/${a.id}`} style={{ color: "#2A2120", fontWeight: 600, textDecoration: "none" }}><code>{a.asset_tag}</code></Link></td>
                <td style={tdStyle}>{a.name}</td>
                <td style={tdStyle}>{a.category}</td>
                <td style={tdStyle}>{a.quantity}{a.tracking_mode === "group" ? " (group)" : ""}</td>
                <td style={tdStyle}>{a.location ?? "—"}</td>
                <td style={tdStyle}><span style={{ display: "inline-flex", alignItems: "center", height: 20, padding: "0 8px", borderRadius: 999, background: CONDITION_COLOR[a.condition]?.bg, color: CONDITION_COLOR[a.condition]?.ink, font: "600 11px Inter" }}>{CONDITION_LABEL[a.condition] ?? a.condition}</span></td>
                <td style={tdStyle}>{a.active ? "Active" : "Deactivated"}</td>
              </tr>
            ))}
            {filtered.length === 0 ? <tr><td colSpan={7} style={{ padding: 16, color: "#635B55", textAlign: "center" }}>No assets match.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </main>
  );
}

const initialState: AssetFormState = {};

function AssetForm({ onSaved }: { onSaved: () => void }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(createAsset, initialState);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [trackingMode, setTrackingMode] = useState("individual");

  useEffect(() => { if (state.ok) { onSaved(); router.refresh(); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [state.ok]);

  return (
    <form action={formAction} style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, marginBottom: 14, background: "#fff", display: "grid", gap: 10 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
        <Field label="Name" name="name" required />
        <label style={labelStyle}>Category
          <select name="category" value={category} onChange={(e) => setCategory(e.target.value)} style={inputStyle}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label style={labelStyle}>Tracking
          <select name="tracking_mode" value={trackingMode} onChange={(e) => setTrackingMode(e.target.value)} style={inputStyle}>
            <option value="individual">Individual</option>
            <option value="group">Group (with quantity)</option>
          </select>
        </label>
        <Field label="Quantity" name="quantity" type="number" defaultValue={trackingMode === "individual" ? "1" : "2"} />
        <Field label="Location / set" name="location" />
        <label style={labelStyle}>Condition
          <select name="condition" defaultValue="good" style={inputStyle}>
            {Object.entries(CONDITION_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <Field label="Purchase date" name="purchase_date" type="date" />
        <Field label="Purchase value (₹)" name="purchase_value_rupees" type="number" />
        <Field label="Vendor" name="vendor" />
        <Field label="Warranty end" name="warranty_end" type="date" />
        <Field label="Serial number" name="serial_number" />
        <Field label="Next service due" name="next_service_due" type="date" />
      </div>
      <Field label="Notes" name="notes" />
      {state.error ? <p role="alert" style={{ font: "500 12.5px Inter", color: "#8A2A20", margin: 0 }}>{state.error}</p> : null}
      <div><button type="submit" disabled={pending} style={btnPrimary}>{pending ? "Saving…" : "Create asset"}</button></div>
    </form>
  );
}

function Field({ label, name, type = "text", defaultValue, required }: { label: string; name: string; type?: string; defaultValue?: string; required?: boolean }) {
  return <label style={labelStyle}>{label}<input name={name} type={type} defaultValue={defaultValue} required={required} style={inputStyle} /></label>;
}

const labelStyle: React.CSSProperties = { display: "grid", gap: 6, font: "600 12px Inter" };
const inputStyle: React.CSSProperties = { height: 36, fontSize: 14, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, background: "#fff" };
const thStyle: React.CSSProperties = { padding: "10px 12px", font: "600 11.5px Inter", color: "#635B55", textTransform: "uppercase" };
const tdStyle: React.CSSProperties = { padding: "10px 12px", verticalAlign: "top" };
const btnPrimary: React.CSSProperties = { height: 36, padding: "0 16px", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 13px Inter", cursor: "pointer" };
const btnSecondary: React.CSSProperties = { height: 36, padding: "0 16px", display: "inline-flex", alignItems: "center", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 13px Inter", cursor: "pointer", textDecoration: "none" };
