"use client";
// S02 Forgot password — AU-11: always "If this ID exists, an email has been sent," whatever
// the User ID. Calls the `forgot-password` Edge Function (no provider wired yet — D25/D30 — so
// a Super Admin hands the link off manually via the Users screen until email is configured).
import { useState } from "react";
import Link from "next/link";

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    const user_login = String(new FormData(e.currentTarget).get("user_login") ?? "").trim().toLowerCase();
    try {
      await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/forgot-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ user_login }),
      });
    } finally {
      // Same UI outcome whether the call succeeded, failed, or the ID doesn't exist (AU-11).
      setPending(false);
      setSent(true);
    }
  }

  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 16 }}>
      <div style={{ width: "min(360px, 100%)", display: "grid", gap: 12 }}>
        <h1 style={{ font: "700 24px 'Baloo 2', system-ui", color: "#2A2120", margin: 0 }}>
          Undr<span style={{ color: "#836536" }}>Ctrl</span> Studios
        </h1>
        {sent ? (
          <p style={{ font: "500 13.5px Inter", color: "#3E3532", margin: 0 }}>
            If this ID exists, an email has been sent. The link works once and expires in 30 minutes.
          </p>
        ) : (
          <form onSubmit={onSubmit} style={{ display: "grid", gap: 12 }}>
            <label style={{ display: "grid", gap: 6, font: "600 12px Inter" }}>
              User ID
              <input name="user_login" autoComplete="username" required pattern="[a-z0-9._]{4,20}"
                autoCapitalize="none" autoCorrect="off" spellCheck={false}
                style={{ height: 44, fontSize: 16, padding: "0 12px", border: "1px solid #756A63", borderRadius: 6 }} />
            </label>
            <button type="submit" disabled={pending}
              style={{ height: 44, border: 0, borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 14px Inter", opacity: pending ? 0.7 : 1 }}>
              {pending ? "Sending…" : "Send reset link"}
            </button>
          </form>
        )}
        <Link href="/login" style={{ font: "500 12.5px Inter", color: "#836536" }}>Back to sign in</Link>
      </div>
    </main>
  );
}
