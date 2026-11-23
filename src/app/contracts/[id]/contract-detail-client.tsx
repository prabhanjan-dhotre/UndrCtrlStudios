"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { updateDraftBody, markContractSent, markSigned, waiveContract, voidContract } from "../actions";
import { FileUploadButton, ViewFileLink } from "@/components/file-upload-button";
import { fmtDateTimeIST } from "@/lib/booking-ui";

const STATUS_COLOR: Record<string, { bg: string; ink: string }> = {
  draft: { bg: "#EFEDE8", ink: "#635B55" }, sent: { bg: "#D3E4FA", ink: "#144A8F" },
  signed: { bg: "#D6ECDF", ink: "#1B5E3B" }, waived: { bg: "#F7E3C9", ink: "#8A4B12" }, void: { bg: "#F3D9D5", ink: "#8A2A20" },
};

type Contract = {
  id: number; contract_no: string; status: string; booking_id: number; frozen_body: string;
  sent_at: string | null; signed_at: string | null; signed_by_name: string | null; signed_scan_path: string | null;
  waived_reason: string | null; void_reason: string | null; created_at: string;
};

export function ContractDetailClient({ contract, booking, canUpdate, isManagerOrAbove }: {
  contract: Contract; booking: { booking_no: string; starts_at: string }; canUpdate: boolean; isManagerOrAbove: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(contract.frozen_body);
  const [showSign, setShowSign] = useState(false);
  const [showWaive, setShowWaive] = useState(false);
  const [showVoid, setShowVoid] = useState(false);

  function run(action: () => Promise<{ error?: string; ok?: boolean }>) {
    setMsg(null);
    startTransition(async () => {
      const r = await action();
      if (r.error) setMsg({ text: r.error, ok: false });
      else { setEditing(false); setShowSign(false); setShowWaive(false); setShowVoid(false); router.refresh(); }
    });
  }

  return (
    <main style={{ padding: 16, maxWidth: 720, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href={`/bookings/${contract.booking_id}`} style={{ font: "500 12.5px Inter", color: "#836536" }}>← Booking {booking.booking_no}</Link>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "10px 0 16px", flexWrap: "wrap", gap: 10 }}>
        <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: 0 }}><code>{contract.contract_no}</code></h1>
        <span style={{ display: "inline-flex", alignItems: "center", height: 26, padding: "0 12px", borderRadius: 999, background: STATUS_COLOR[contract.status]?.bg, color: STATUS_COLOR[contract.status]?.ink, font: "600 12px Inter" }}>{contract.status}</span>
      </div>

      {msg ? <p role={msg.ok ? undefined : "alert"} style={{ font: "500 12.5px Inter", color: msg.ok ? "#1B5E3B" : "#8A2A20", marginBottom: 10 }}>{msg.text}</p> : null}
      {contract.status === "void" ? <Banner>Void — {contract.void_reason}</Banner> : null}
      {contract.status === "waived" ? <Banner>Waived — {contract.waived_reason}</Banner> : null}
      {contract.status === "signed" ? <Banner>Signed by {contract.signed_by_name} on {contract.signed_at ? fmtDateTimeIST(contract.signed_at) : "—"}</Banner> : null}
      {contract.sent_at ? <p style={{ font: "400 11.5px Inter", color: "#635B55" }}>Sent {fmtDateTimeIST(contract.sent_at)}.</p> : null}

      <Section title="Agreement text" right={contract.status === "draft" && canUpdate && !editing ? <button onClick={() => setEditing(true)} style={btnSecondary}>Edit</button> : null}>
        {editing ? (
          <div style={{ display: "grid", gap: 8 }}>
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={18} style={{ ...inputStyle, fontFamily: "monospace", fontSize: 12.5, resize: "vertical" }} />
            <div style={{ display: "flex", gap: 8 }}>
              <button disabled={pending} onClick={() => run(() => updateDraftBody(contract.id, body))} style={btnPrimary}>Save</button>
              <button onClick={() => { setBody(contract.frozen_body); setEditing(false); }} style={btnSecondary}>Cancel</button>
            </div>
          </div>
        ) : (
          <pre style={{ whiteSpace: "pre-wrap", font: "400 13px Inter", color: "#2A2120", margin: 0 }}>{contract.frozen_body}</pre>
        )}
      </Section>

      <Section title="Signed scan">
        {contract.signed_scan_path ? <ViewFileLink bucket="contracts" path={contract.signed_scan_path} label="View signed scan" /> : <span style={{ color: "#635B55", font: "400 13px Inter" }}>Not uploaded yet.</span>}
      </Section>

      <Section title="Actions">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {contract.status === "draft" && isManagerOrAbove ? <button disabled={pending} onClick={() => run(() => markContractSent(contract.id))} style={btnPrimary}>Mark sent</button> : null}
          {(contract.status === "draft" || contract.status === "sent") ? <button disabled={pending} onClick={() => setShowSign((v) => !v)} style={btnSecondary}>{showSign ? "Close" : "Mark signed"}</button> : null}
          {isManagerOrAbove && contract.status !== "signed" && contract.status !== "void" ? <button disabled={pending} onClick={() => setShowWaive((v) => !v)} style={btnSecondary}>{showWaive ? "Close" : "Waive"}</button> : null}
          {isManagerOrAbove && contract.status !== "void" ? <button disabled={pending} onClick={() => setShowVoid((v) => !v)} style={{ ...btnSecondary, borderColor: "#8A2A20", color: "#8A2A20" }}>{showVoid ? "Close" : "Void"}</button> : null}
        </div>
        {!isManagerOrAbove ? <p style={{ font: "400 11.5px Inter", color: "#635B55", marginTop: 8 }}>Sending, waiving or voiding needs a Studio Manager or Super Admin.</p> : null}

        {showSign ? <SignForm bookingId={contract.booking_id} contractId={contract.id} pending={pending} onSign={(name, path) => run(() => markSigned(contract.id, name, path))} /> : null}
        {showWaive ? <ReasonForm pending={pending} label="Waive" onSubmit={(r) => run(() => waiveContract(contract.id, r))} /> : null}
        {showVoid ? <ReasonForm pending={pending} label="Void" danger onSubmit={(r) => run(() => voidContract(contract.id, r))} /> : null}
      </Section>
    </main>
  );
}

function SignForm({ bookingId, contractId, pending, onSign }: { bookingId: number; contractId: number; pending: boolean; onSign: (name: string, path: string) => void }) {
  const [name, setName] = useState("");
  const [path, setPath] = useState<string | null>(null);
  return (
    <div style={{ display: "grid", gap: 8, marginTop: 10, borderTop: "1px solid #DDD9D0", paddingTop: 10 }}>
      <label style={{ display: "grid", gap: 4, font: "600 11.5px Inter" }}>Signed by<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name of signatory" style={inputStyle} /></label>
      <FileUploadButton bucket="contracts" path={`${bookingId}/${contractId}`} label={path ? "Scan uploaded ✓" : "Upload signed scan"} onUploaded={setPath} />
      <div><button disabled={pending || !name.trim() || !path} onClick={() => path && onSign(name, path)} style={btnPrimary}>Confirm signed</button></div>
    </div>
  );
}
function ReasonForm({ pending, label, danger, onSubmit }: { pending: boolean; label: string; danger?: boolean; onSubmit: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  return (
    <div style={{ display: "flex", gap: 8, marginTop: 10, borderTop: "1px solid #DDD9D0", paddingTop: 10, alignItems: "center" }}>
      <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (required)" style={{ ...inputStyle, flex: 1 }} />
      <button disabled={pending || !reason.trim()} onClick={() => onSubmit(reason)} style={danger ? { ...btnSecondary, borderColor: "#8A2A20", color: "#8A2A20" } : btnPrimary}>{label}</button>
    </div>
  );
}
function Banner({ children }: { children: React.ReactNode }) {
  return <div style={{ padding: "10px 14px", borderRadius: 8, background: "#FDF4D4", color: "#8A4B12", font: "400 12.5px Inter", marginBottom: 14 }}>{children}</div>;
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

const inputStyle: React.CSSProperties = { fontSize: 13, padding: "0 8px", height: 34, border: "1px solid #756A63", borderRadius: 6, width: "100%" };
const btnPrimary: React.CSSProperties = { height: 34, padding: "0 14px", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 12.5px Inter", cursor: "pointer" };
const btnSecondary: React.CSSProperties = { height: 34, padding: "0 14px", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 12.5px Inter", cursor: "pointer" };
