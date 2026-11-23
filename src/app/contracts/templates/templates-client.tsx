"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { saveTemplateVersion } from "../actions";
import { SHOOT_TYPE_LABEL, fmtDateIST } from "@/lib/booking-ui";

type TemplateVersion = { id: number; shoot_type: string; version: number; title: string; body: string; is_current: boolean; created_at: string };

export function TemplatesClient({ byShootType, canEdit }: { byShootType: { shootType: string; versions: TemplateVersion[] }[]; canEdit: boolean }) {
  const [openType, setOpenType] = useState<string | null>(null);

  return (
    <main style={{ padding: 16, maxWidth: 760, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/contracts" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Contracts</Link>
      <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: "10px 0 16px" }}>Contract templates</h1>
      <p style={{ font: "400 12.5px Inter", color: "#635B55", marginBottom: 16 }}>
        Merge fields: {"{{studio_legal_name}} {{client_name}} {{company_name}} {{booking_no}} {{shoot_date}} {{shoot_time}} {{shoot_type_label}} {{package_rate}} {{advance_amount}} {{overtime_rate}}"}
      </p>

      {byShootType.map(({ shootType, versions }) => {
        const current = versions.find((v) => v.is_current);
        return (
          <section key={shootType} style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, background: "#fff", marginBottom: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <h2 style={{ font: "600 14px Inter", color: "#2A2120", margin: 0 }}>{SHOOT_TYPE_LABEL[shootType] ?? shootType}</h2>
              {canEdit ? <button onClick={() => setOpenType(openType === shootType ? null : shootType)} style={btnSecondary}>{openType === shootType ? "Close" : "Edit (new version)"}</button> : null}
            </div>
            {current ? (
              <>
                <p style={{ font: "500 12.5px Inter", color: "#635B55", margin: "0 0 8px" }}>v{current.version} — {current.title} · {fmtDateIST(current.created_at)}</p>
                {openType === shootType ? (
                  <EditForm shootType={shootType} current={current} onSaved={() => setOpenType(null)} />
                ) : (
                  <pre style={{ whiteSpace: "pre-wrap", font: "400 12.5px Inter", color: "#2A2120", margin: 0, maxHeight: 160, overflowY: "auto" }}>{current.body}</pre>
                )}
              </>
            ) : <p style={{ font: "400 13px Inter", color: "#635B55" }}>No template yet.</p>}
            {versions.length > 1 ? (
              <details style={{ marginTop: 10 }}>
                <summary style={{ font: "600 11.5px Inter", color: "#836536", cursor: "pointer" }}>Version history ({versions.length})</summary>
                <div style={{ display: "grid", gap: 4, marginTop: 6 }}>
                  {versions.map((v) => <div key={v.id} style={{ font: "400 12px Inter", color: "#635B55" }}>v{v.version} — {v.title} · {fmtDateIST(v.created_at)}{v.is_current ? " (current)" : ""}</div>)}
                </div>
              </details>
            ) : null}
          </section>
        );
      })}
    </main>
  );
}

function EditForm({ shootType, current, onSaved }: { shootType: string; current: TemplateVersion; onSaved: () => void }) {
  const router = useRouter();
  const [title, setTitle] = useState(current.title);
  const [body, setBody] = useState(current.body);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    setError(null);
    startTransition(async () => {
      const r = await saveTemplateVersion(shootType, title, body);
      if (r.error) setError(r.error);
      else { onSaved(); router.refresh(); }
    });
  }

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <input value={title} onChange={(e) => setTitle(e.target.value)} style={inputStyle} />
      <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={16} style={{ ...inputStyle, fontFamily: "monospace", fontSize: 12, resize: "vertical" }} />
      {error ? <p role="alert" style={{ font: "500 12.5px Inter", color: "#8A2A20", margin: 0 }}>{error}</p> : null}
      <div><button disabled={pending} onClick={submit} style={btnPrimary}>{pending ? "Saving…" : "Save as new version"}</button></div>
    </div>
  );
}

const inputStyle: React.CSSProperties = { fontSize: 13, padding: "0 8px", height: 34, border: "1px solid #756A63", borderRadius: 6, width: "100%" };
const btnPrimary: React.CSSProperties = { height: 34, padding: "0 14px", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 12.5px Inter", cursor: "pointer" };
const btnSecondary: React.CSSProperties = { height: 32, padding: "0 12px", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 12px Inter", cursor: "pointer" };
