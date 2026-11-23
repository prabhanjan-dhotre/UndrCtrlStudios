"use client";
// S12 Clients — list + create/edit, BK-09 duplicate warning, AU-06 masked PAN with a logged
// reveal. Edit happens inline (a full detail page with booking/invoice history tabs arrives
// once M2/M5 exist to populate them). Saves refresh from the server rather than splicing form
// values into local state, so PAN masking stays authoritative for the viewer's own role.
import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  createClient, updateClient, setClientActive, revealPan, checkDuplicateMobile,
  type ClientFormState,
} from "./actions";
import type { Visibility } from "@/lib/field-visibility";

type ClientRow = {
  id: number; client_type: string; company_name: string | null; contact_name: string;
  mobile: string; email: string | null; address: string | null; pan: string | null;
  gstin: string | null; active: boolean; created_at: string;
  panMasked: boolean; panHidden: boolean;
};

const TYPE_LABEL: Record<string, string> = {
  company_gst: "Company with GST", company_no_gst: "Company without GST", individual: "Individual",
};

export function ClientsClient({
  initialClients, canCreate, panVisibility: _panVisibility,
}: { initialClients: ClientRow[]; canCreate: boolean; panVisibility: Visibility }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [, startTransition] = useTransition();
  const [banner, setBanner] = useState<string | null>(null);
  const [rowMsg, setRowMsg] = useState<Record<number, string>>({});
  const [revealed, setRevealed] = useState<Record<number, string>>({});

  const filtered = initialClients.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [c.company_name, c.contact_name, c.mobile, c.gstin].some((v) => v?.toLowerCase().includes(q));
  });

  function doReveal(id: number) {
    startTransition(async () => {
      const r = await revealPan(id);
      if (r.error) return setRowMsg((m) => ({ ...m, [id]: r.error! }));
      if (r.pan) setRevealed((rv) => ({ ...rv, [id]: r.pan! }));
    });
  }
  function toggleActive(id: number, active: boolean) {
    startTransition(async () => {
      const r = await setClientActive(id, active);
      if (r.error) setRowMsg((m) => ({ ...m, [id]: r.error! }));
      else router.refresh();
    });
  }

  function onSaved(warning?: string) {
    setShowForm(false);
    setEditing(null);
    setBanner(warning ?? null);
    router.refresh();
  }

  return (
    <main style={{ padding: 16, maxWidth: 1000, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/home" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Home</Link>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "10px 0 16px" }}>
        <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: 0 }}>Clients</h1>
        {canCreate ? (
          <button onClick={() => setShowForm((v) => !v)} style={btnPrimary}>{showForm ? "Close" : "New client"}</button>
        ) : null}
      </div>

      {banner ? <p style={{ font: "500 12.5px Inter", color: "#8A4B12", marginBottom: 10 }}>{banner}</p> : null}
      {showForm ? <ClientForm onSaved={onSaved} /> : null}

      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, phone or GSTIN"
        style={{ width: "100%", height: 38, padding: "0 12px", border: "1px solid #756A63", borderRadius: 6, fontSize: 14, margin: "0 0 14px" }} />

      <div style={{ border: "1px solid #DDD9D0", borderRadius: 10, overflow: "hidden", background: "#FFFFFF" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead><tr style={{ background: "#EFEDE8", textAlign: "left" }}>
            {["Client", "Contact", "Type", "GSTIN", "PAN", "Status", ""].map((h) => (
              <th key={h} style={thStyle}>{h}</th>
            ))}
          </tr></thead>
          <tbody>
            {filtered.map((c) => (
              <tr key={c.id} style={{ borderTop: "1px solid #DDD9D0" }}>
                {editing === c.id ? (
                  <td colSpan={7} style={{ padding: 12 }}>
                    <ClientForm client={c} onSaved={onSaved} onCancel={() => setEditing(null)} />
                  </td>
                ) : (
                  <>
                    <td style={tdStyle}><Link href={`/clients/${c.id}`} style={{ color: "#2A2120", fontWeight: 600, textDecoration: "none" }}>{c.company_name ?? c.contact_name}</Link></td>
                    <td style={tdStyle}>{c.contact_name}<div style={{ color: "#635B55", fontSize: 11.5 }}>{c.mobile}</div></td>
                    <td style={tdStyle}>{TYPE_LABEL[c.client_type] ?? c.client_type}</td>
                    <td style={tdStyle}><code>{c.gstin ?? "—"}</code></td>
                    <td style={tdStyle}>
                      {c.panHidden ? "—" : revealed[c.id] ? (
                        <code>{revealed[c.id]}</code>
                      ) : c.panMasked ? (
                        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <code>{c.pan ?? "—"}</code>
                          {c.pan ? <button onClick={() => doReveal(c.id)} style={linkBtn}>Show</button> : null}
                        </span>
                      ) : (
                        <code>{c.pan ?? "—"}</code>
                      )}
                    </td>
                    <td style={tdStyle}>
                      <span style={{ color: c.active ? "#1B5E3B" : "#8A2A20", fontWeight: 600 }}>{c.active ? "Active" : "Deactivated"}</span>
                    </td>
                    <td style={{ ...tdStyle, display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {canCreate ? <button onClick={() => setEditing(c.id)} style={btnSecondary}>Edit</button> : null}
                      {canCreate ? <button onClick={() => toggleActive(c.id, !c.active)} style={btnSecondary}>{c.active ? "Deactivate" : "Reactivate"}</button> : null}
                    </td>
                  </>
                )}
              </tr>
            ))}
            {filtered.length === 0 ? (
              <tr><td colSpan={7} style={{ padding: 16, color: "#635B55", textAlign: "center" }}>No clients match that search.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {Object.entries(rowMsg).filter(([, v]) => v).map(([id, text]) => (
        <p key={id} style={{ font: "500 12px Inter", color: "#8A4B12", marginTop: 8 }}>{text}</p>
      ))}
    </main>
  );
}

const initialFormState: ClientFormState = {};

function ClientForm({ client, onSaved, onCancel }: {
  client?: ClientRow;
  onSaved: (warning?: string) => void;
  onCancel?: () => void;
}) {
  const boundUpdate = client
    ? async (_prev: ClientFormState, formData: FormData) => updateClient(client.id, formData)
    : createClient;
  const [state, formAction, pending] = useActionState(boundUpdate, initialFormState);
  const [dup, setDup] = useState<{ id: number; label: string } | null>(null);
  const [type, setType] = useState(client?.client_type ?? "company_gst");

  useEffect(() => {
    if (state.ok) onSaved(state.warning);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.ok]);

  async function checkMobile(mobile: string) {
    setDup(null);
    if (!/^\+91[0-9]{10}$/.test(mobile)) return;
    const found = await checkDuplicateMobile(mobile);
    if (found && found.id !== client?.id) setDup({ id: found.id, label: found.company_name ?? found.contact_name });
  }

  return (
    <form action={formAction} style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, marginBottom: 14, background: "#FFFFFF", display: "grid", gap: 10 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
        <label style={labelStyle}>Client type
          <select name="client_type" value={type} onChange={(e) => setType(e.target.value)} style={inputStyle}>
            <option value="company_gst">Company with GST</option>
            <option value="company_no_gst">Company without GST</option>
            <option value="individual">Individual</option>
          </select>
        </label>
        {type !== "individual" ? (
          <Field label="Company name" name="company_name" defaultValue={client?.company_name ?? ""} />
        ) : <div />}
        <Field label="Contact name" name="contact_name" defaultValue={client?.contact_name ?? ""} required />
        <Field label="Mobile (+91…)" name="mobile" defaultValue={client?.mobile ?? "+91"} required onBlur={(e) => checkMobile(e.target.value)} />
        <Field label="Email" name="email" type="email" defaultValue={client?.email ?? ""} />
        <Field label="Address" name="address" defaultValue={client?.address ?? ""} />
        <Field label={`GSTIN${type === "company_gst" ? " (required)" : ""}`} name="gstin" defaultValue={client?.gstin ?? ""} />
        <Field label="PAN" name="pan" defaultValue={client?.pan ?? ""} placeholder="Auto-filled from GSTIN if blank" />
      </div>
      {dup ? (
        <p style={{ font: "500 12.5px Inter", color: "#8A4B12", margin: 0 }}>
          This phone number is already on file for <strong>{dup.label}</strong>. Saving anyway creates a second client.
        </p>
      ) : null}
      {state.error ? <p role="alert" style={{ font: "500 12.5px Inter", color: "#8A2A20", margin: 0 }}>{state.error}</p> : null}
      <div style={{ display: "flex", gap: 8 }}>
        <button type="submit" disabled={pending} style={btnPrimary}>{pending ? "Saving…" : client ? "Save changes" : "Create client"}</button>
        {onCancel ? <button type="button" onClick={onCancel} style={btnSecondary}>Cancel</button> : null}
      </div>
    </form>
  );
}

function Field({ label, name, defaultValue, type = "text", required, placeholder, onBlur }: {
  label: string; name: string; defaultValue: string; type?: string; required?: boolean;
  placeholder?: string; onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
}) {
  return (
    <label style={labelStyle}>
      {label}
      <input name={name} type={type} defaultValue={defaultValue} required={required} placeholder={placeholder} onBlur={onBlur} style={inputStyle} />
    </label>
  );
}

const labelStyle: React.CSSProperties = { display: "grid", gap: 6, font: "600 12px Inter" };
const inputStyle: React.CSSProperties = { height: 36, fontSize: 14, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, background: "#fff" };
const thStyle: React.CSSProperties = { padding: "10px 12px", font: "600 11.5px Inter", color: "#635B55", textTransform: "uppercase" };
const tdStyle: React.CSSProperties = { padding: "10px 12px", verticalAlign: "top" };
const btnPrimary: React.CSSProperties = { height: 36, padding: "0 16px", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 13px Inter", cursor: "pointer" };
const btnSecondary: React.CSSProperties = { height: 28, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 11.5px Inter", cursor: "pointer" };
const linkBtn: React.CSSProperties = { background: "none", border: "none", padding: 0, font: "600 12px Inter", color: "#836536", textDecoration: "underline", cursor: "pointer" };
