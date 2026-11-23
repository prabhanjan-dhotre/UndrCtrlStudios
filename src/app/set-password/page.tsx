"use client";
// Set new password — reached from a recovery link (AU-11) or forced at first login when the
// account was created with a temporary password (AU-15). Shows the password rule live. On
// success, clears must_change_password (public.clear_must_change_password(), self-scoped via
// auth.uid()) and sends the person on to Home.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { passwordRuleProblem as ruleProblem } from "@/lib/password-rules";

export default function SetPasswordPage() {
  const router = useRouter();
  const supabase = supabaseBrowser();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    (async () => {
      // A recovery link lands as ?code=... (PKCE); exchange it for a session if present.
      const url = new URL(window.location.href);
      const code = url.searchParams.get("code");
      if (code) {
        await supabase.auth.exchangeCodeForSession(code);
        url.searchParams.delete("code");
        window.history.replaceState({}, "", url.toString());
      }
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        router.replace("/login");
        return;
      }
      setReady(true);
    })();
  }, [router, supabase]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const problem = ruleProblem(password);
    if (problem) return setError(problem);
    if (password !== confirm) return setError("Passwords don't match");
    setPending(true);
    const { error: updErr } = await supabase.auth.updateUser({ password });
    if (updErr) {
      setPending(false);
      return setError(updErr.message);
    }
    await supabase.rpc("clear_must_change_password");
    router.replace("/home");
  }

  const problem = ruleProblem(password);

  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 16 }}>
      {!ready ? (
        <p style={{ font: "400 13px Inter", color: "#635B55" }}>Loading…</p>
      ) : (
        <form onSubmit={onSubmit} style={{ width: "min(360px, 100%)", display: "grid", gap: 12 }}>
          <h1 style={{ font: "700 20px 'Baloo 2', system-ui", color: "#2A2120", margin: 0 }}>Set a new password</h1>
          <label style={{ display: "grid", gap: 6, font: "600 12px Inter" }}>
            New password
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              style={{ height: 44, fontSize: 16, padding: "0 12px", border: "1px solid #756A63", borderRadius: 6 }} />
          </label>
          <p style={{ font: "400 11.5px Inter", color: password && !problem ? "#1B5E3B" : "#635B55", margin: 0 }}>
            {password && !problem ? "✓ Meets the password rules" : "12+ characters, not a common or known-breached password"}
          </p>
          <label style={{ display: "grid", gap: 6, font: "600 12px Inter" }}>
            Confirm new password
            <input type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              style={{ height: 44, fontSize: 16, padding: "0 12px", border: "1px solid #756A63", borderRadius: 6 }} />
          </label>
          {error ? <p role="alert" style={{ font: "500 12.5px Inter", color: "#8A2A20", margin: 0 }}>{error}</p> : null}
          <button type="submit" disabled={pending}
            style={{ height: 44, border: 0, borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 14px Inter", opacity: pending ? 0.7 : 1 }}>
            {pending ? "Saving…" : "Set password"}
          </button>
        </form>
      )}
    </main>
  );
}
