"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createVendor, setVendorActive } from "../actions";

type Vendor = { id: number; name: string; trade: string | null; phone: string | null; email: string | null; gstin: string | null; active: boolean };

export function VendorsClient({ initialVendors }: { initialVendors: Vendor[] }) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function submit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const r = await createVendor(formData);
      if (r.error) setError(r.error);
      else { setShowForm(false); router.refresh(); }
    });
  }
  function toggle(id: number, active: boolean) {
    startTransition(async () => {
      const r = await setVendorActive(id, active);
      if (r.error) setError(r.error); else router.refresh();
    });
  }

  return (
    <main style={{ padding: 16, maxWidth: 760, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/maintenance" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Maintenance</Link>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "10px 0 16px" }}>
        <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: 0 }}>Vendors</h1>
        <button onClick={() => setShowForm((v) => !v)} style={btnPrimary}>{showForm ? "Close" : "New vendor"}</button>
      </div>

      {showForm ? (
        <form action={submit} style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, marginBottom: 14, background: "#fff", display: "grid", gap: 10 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <input name="name" placeholder="Name" required style={inputStyle} />
            <input name="trade" placeholder="Trade (e.g. AC repair)" style={inputStyle} />
            <input name="phone" placeholder="Phone" style={inputStyle} />
            <input name="email" placeholder="Email" style={inputStyle} />
            <input name="gstin" placeholder="GSTIN" style={inputStyle} />
          </div>
          {error ? <p role="alert" style={{ font: "500 12.5px Inter", color: "#8A2A20", margin: 0 }}>{error}</p> : null}
          <div><button type="submit" disabled={pending} style={btnPrimary}>Create</button></div>
        </form>
      ) : null}

      <div style={{ border: "1px solid #DDD9D0", borderRadius: 10, overflow: "hidden", background: "#FFFFFF" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead><tr style={{ background: "#EFEDE8", textAlign: "left" }}>{["Name", "Trade", "Phone", "Email", "Status", ""].map((h) => <th key={h} style={thStyle}>{h}</th>)}</tr></thead>
          <tbody>
            {initialVendors.map((v) => (
              <tr key={v.id} style={{ borderTop: "1px solid #DDD9D0" }}>
                <td style={tdStyle}>{v.name}</td>
                <td style={tdStyle}>{v.trade ?? "—"}</td>
                <td style={tdStyle}>{v.phone ?? "—"}</td>
                <td style={tdStyle}>{v.email ?? "—"}</td>
                <td style={tdStyle}>{v.active ? "Active" : "Deactivated"}</td>
                <td style={tdStyle}><button disabled={pending} onClick={() => toggle(v.id, !v.active)} style={btnSecondary}>{v.active ? "Deactivate" : "Reactivate"}</button></td>
              </tr>
            ))}
            {initialVendors.length === 0 ? <tr><td colSpan={6} style={{ padding: 16, color: "#635B55", textAlign: "center" }}>No vendors yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </main>
  );
}

const inputStyle: React.CSSProperties = { height: 36, fontSize: 14, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6 };
const thStyle: React.CSSProperties = { padding: "10px 12px", font: "600 11.5px Inter", color: "#635B55", textTransform: "uppercase" };
const tdStyle: React.CSSProperties = { padding: "10px 12px", verticalAlign: "top" };
const btnPrimary: React.CSSProperties = { height: 36, padding: "0 16px", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 13px Inter", cursor: "pointer" };
const btnSecondary: React.CSSProperties = { height: 28, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 11.5px Inter", cursor: "pointer" };
