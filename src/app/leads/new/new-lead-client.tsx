"use client";
// New lead form (LD-01, LD-05 duplicate warning). Mirrors the clients-client.tsx pattern:
// non-blocking duplicate check on blur, server recomputes nothing here since there's no money.
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createLead, checkDuplicateLead, type LeadFormState } from "../actions";

const initial: LeadFormState = {};

export function NewLeadClient({ sources, users }: { sources: string[]; users: { id: string; full_name: string }[] }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(createLead, initial);
  const [source, setSource] = useState(sources[0] ?? "");
  const [dupes, setDupes] = useState<{ id: number; name: string }[]>([]);

  useEffect(() => {
    if (state.ok && state.leadId) router.push(`/leads/${state.leadId}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.ok]);

  async function checkDup(phone: string, email: string) {
    setDupes(await checkDuplicateLead(phone.trim() || null, email.trim() || null));
  }

  return (
    <main style={{ padding: 16, maxWidth: 640, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/leads" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Leads</Link>
      <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: "10px 0 16px" }}>New lead</h1>

      <form action={formAction} style={{ display: "grid", gap: 10, border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, background: "#fff" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <Field label="Name" name="name" required />
          <Field label="Company (optional)" name="company" />
          <label style={labelStyle}>Phone
            <input name="phone" style={inputStyle} onBlur={(e) => checkDup(e.target.value, (e.target.form?.elements.namedItem("email") as HTMLInputElement | null)?.value ?? "")} />
          </label>
          <label style={labelStyle}>Email
            <input name="email" type="email" style={inputStyle} onBlur={(e) => checkDup((e.target.form?.elements.namedItem("phone") as HTMLInputElement | null)?.value ?? "", e.target.value)} />
          </label>
        </div>
        {dupes.length > 0 ? (
          <p style={{ font: "500 12.5px Inter", color: "#8A4B12", margin: 0 }}>
            Possible existing lead{dupes.length > 1 ? "s" : ""}: {dupes.map((d) => d.name).join(", ")}. Saving anyway creates a new lead.
          </p>
        ) : null}

        <label style={labelStyle}>Source
          <select name="source" value={source} onChange={(e) => setSource(e.target.value)} required style={inputStyle}>
            {sources.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        {source === "Referral" ? <Field label="Referrer name" name="referrer_name" /> : null}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <Field label="Instagram handle" name="instagram_handle" />
          <Field label="Shoot type interest" name="shoot_type_interest" placeholder="e.g. product video" />
          <Field label="Rough dates" name="rough_dates" placeholder="e.g. mid-Nov, flexible" />
          <label style={labelStyle}>Assign to
            <select name="assigned_to" defaultValue="" style={inputStyle}>
              <option value="">Unassigned</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
            </select>
          </label>
        </div>
        <Field label="Next follow-up date" name="next_follow_up_at" type="date" />
        <Field label="Follow-up note" name="follow_up_note" />
        <label style={labelStyle}>Notes
          <textarea name="lead_notes" rows={3} style={textareaStyle} />
        </label>

        {state.error ? <p role="alert" style={{ font: "500 12.5px Inter", color: "#8A2A20", margin: 0 }}>{state.error}</p> : null}
        <button type="submit" disabled={pending} style={btnPrimary}>{pending ? "Saving…" : "Create lead"}</button>
      </form>
    </main>
  );
}

function Field({ label, name, type = "text", required, placeholder }: {
  label: string; name: string; type?: string; required?: boolean; placeholder?: string;
}) {
  return (
    <label style={labelStyle}>
      {label}
      <input name={name} type={type} required={required} placeholder={placeholder} style={inputStyle} />
    </label>
  );
}

const labelStyle: React.CSSProperties = { display: "grid", gap: 6, font: "600 12px Inter" };
const inputStyle: React.CSSProperties = { height: 36, fontSize: 14, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, background: "#fff" };
const textareaStyle: React.CSSProperties = { fontSize: 14, padding: 8, border: "1px solid #756A63", borderRadius: 6, background: "#fff", resize: "vertical" };
const btnPrimary: React.CSSProperties = { height: 40, padding: "0 16px", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 14px Inter", cursor: "pointer" };
