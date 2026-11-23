"use client";
// My Profile — change password, set up/remove the authenticator app (AU-17, native Supabase
// Auth TOTP — nothing hand-rolled), and recent sign-ins (AU-16). All calls here are scoped to
// the signed-in user's own session; nothing here can act on anyone else's account.
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase/client";
import { passwordRuleProblem } from "@/lib/password-rules";

type Factor = { id: string; status: string; friendly_name?: string | null; created_at: string };
type SignIn = { at: string; success: boolean; ip: string | null };

export function ProfileClient({
  fullName, userLogin, email, profiles, signIns,
}: {
  fullName: string; userLogin: string; email: string; profiles: string[]; signIns: SignIn[];
}) {
  const supabase = supabaseBrowser();

  // -- password --
  const [pw, setPw] = useState("");
  const [pwConfirm, setPwConfirm] = useState("");
  const [pwMsg, setPwMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [pwPending, setPwPending] = useState(false);

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    const problem = passwordRuleProblem(pw);
    if (problem) return setPwMsg({ text: problem, ok: false });
    if (pw !== pwConfirm) return setPwMsg({ text: "Passwords don't match", ok: false });
    setPwPending(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setPwPending(false);
    if (error) return setPwMsg({ text: error.message, ok: false });
    setPw(""); setPwConfirm("");
    setPwMsg({ text: "Password updated", ok: true });
  }

  // -- TOTP --
  const [factors, setFactors] = useState<Factor[]>([]);
  const [enroll, setEnroll] = useState<{ factorId: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [totpMsg, setTotpMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [totpPending, setTotpPending] = useState(false);

  async function refreshFactors() {
    const { data } = await supabase.auth.mfa.listFactors();
    setFactors((data?.totp ?? []) as Factor[]);
  }
  useEffect(() => { refreshFactors(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function startEnroll() {
    setTotpMsg(null);
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp" });
    if (error || !data) return setTotpMsg({ text: error?.message ?? "Could not start enrollment", ok: false });
    setEnroll({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  }

  async function verifyEnroll(e: React.FormEvent) {
    e.preventDefault();
    if (!enroll) return;
    setTotpPending(true);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: enroll.factorId, code });
    setTotpPending(false);
    if (error) return setTotpMsg({ text: "That code didn't verify — try the next one from your app", ok: false });
    await supabase.rpc("set_totp_enabled", { v: true });
    setEnroll(null);
    setCode("");
    setTotpMsg({ text: "Two-step login is on", ok: true });
    refreshFactors();
  }

  async function removeFactor(factorId: string) {
    setTotpPending(true);
    const { error } = await supabase.auth.mfa.unenroll({ factorId });
    setTotpPending(false);
    if (error) return setTotpMsg({ text: error.message, ok: false });
    const remaining = factors.filter((f) => f.id !== factorId && f.status === "verified");
    if (remaining.length === 0) await supabase.rpc("set_totp_enabled", { v: false });
    setTotpMsg({ text: "Authenticator app removed", ok: true });
    refreshFactors();
  }

  const verifiedFactors = factors.filter((f) => f.status === "verified");

  return (
    <main style={{ padding: 16, maxWidth: 640, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/home" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Home</Link>
      <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: "10px 0 4px" }}>{fullName || userLogin}</h1>
      <p style={{ font: "400 12.5px Inter", color: "#635B55", margin: "0 0 20px" }}>
        {userLogin} · {email} · {profiles.join(", ") || "No profile assigned"}
      </p>

      <Section title="Change password">
        <form onSubmit={changePassword} style={{ display: "grid", gap: 10, maxWidth: 320 }}>
          <Field label="New password" value={pw} onChange={setPw} type="password" />
          <Field label="Confirm new password" value={pwConfirm} onChange={setPwConfirm} type="password" />
          <button type="submit" disabled={pwPending} style={btnPrimary}>{pwPending ? "Saving…" : "Update password"}</button>
          {pwMsg ? <Msg ok={pwMsg.ok}>{pwMsg.text}</Msg> : null}
        </form>
      </Section>

      <Section title="Two-step login (authenticator app)">
        {verifiedFactors.length > 0 ? (
          <div style={{ display: "grid", gap: 8 }}>
            {verifiedFactors.map((f) => (
              <div key={f.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "8px 0" }}>
                <span style={{ font: "500 13px Inter", color: "#1B5E3B" }}>✓ Enabled{f.friendly_name ? ` — ${f.friendly_name}` : ""}</span>
                <button onClick={() => removeFactor(f.id)} disabled={totpPending} style={btnSecondary}>Remove</button>
              </div>
            ))}
          </div>
        ) : enroll ? (
          <form onSubmit={verifyEnroll} style={{ display: "grid", gap: 10, maxWidth: 320 }}>
            <div style={{ width: 160, height: 160, border: "1px solid #DDD9D0", borderRadius: 8, overflow: "hidden" }}
              dangerouslySetInnerHTML={{ __html: enroll.qr }} />
            <p style={{ font: "400 11.5px Inter", color: "#635B55", margin: 0 }}>
              Scan with your authenticator app, or enter this key by hand:{" "}
              <code style={{ background: "#EFEDE8", padding: "2px 6px", borderRadius: 4 }}>{enroll.secret}</code>
            </p>
            <Field label="6-digit code" value={code} onChange={setCode} inputMode="numeric" maxLength={6} />
            <button type="submit" disabled={totpPending} style={btnPrimary}>{totpPending ? "Verifying…" : "Verify and enable"}</button>
          </form>
        ) : (
          <div>
            <p style={{ font: "400 12.5px Inter", color: "#635B55", margin: "0 0 10px" }}>
              Adds a 6-digit code from an authenticator app to sign-in, on top of your password.
            </p>
            <button onClick={startEnroll} style={btnPrimary}>Set up authenticator app</button>
          </div>
        )}
        {totpMsg ? <div style={{ marginTop: 8 }}><Msg ok={totpMsg.ok}>{totpMsg.text}</Msg></div> : null}
      </Section>

      <Section title="Recent sign-ins">
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <tbody>
            {signIns.length === 0 ? (
              <tr><td style={{ padding: "6px 0", color: "#635B55" }}>No sign-ins recorded yet</td></tr>
            ) : signIns.map((s, i) => (
              <tr key={i} style={{ borderTop: i ? "1px solid #EFEDE8" : "none" }}>
                <td style={{ padding: "6px 0", color: "#2A2120" }}>{new Date(s.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</td>
                <td style={{ padding: "6px 0", color: s.success ? "#1B5E3B" : "#8A2A20", fontWeight: 600 }}>{s.success ? "Success" : "Failed"}</td>
                <td style={{ padding: "6px 0", color: "#635B55" }}>{s.ip ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, marginBottom: 16, background: "#FFFFFF" }}>
      <h2 style={{ font: "600 14px Inter", color: "#2A2120", margin: "0 0 12px" }}>{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, value, onChange, type = "text", inputMode, maxLength }: {
  label: string; value: string; onChange: (v: string) => void; type?: string;
  inputMode?: "numeric"; maxLength?: number;
}) {
  return (
    <label style={{ display: "grid", gap: 6, font: "600 12px Inter" }}>
      {label}
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} inputMode={inputMode} maxLength={maxLength} required
        style={{ height: 40, fontSize: 16, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6 }} />
    </label>
  );
}

function Msg({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return <p role={ok ? undefined : "alert"} style={{ font: "500 12.5px Inter", color: ok ? "#1B5E3B" : "#8A2A20", margin: 0 }}>{children}</p>;
}

const btnPrimary: React.CSSProperties = { height: 38, padding: "0 16px", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 13px Inter", cursor: "pointer" };
const btnSecondary: React.CSSProperties = { height: 30, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 11.5px Inter", cursor: "pointer" };
