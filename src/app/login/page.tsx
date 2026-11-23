"use client";
// S01 Login — staff sign in with a User ID, never an email (AU-10..AU-14). A second step
// (AU-17) appears only for accounts with a verified TOTP factor — the same form gains an
// "Authentication code" field; user_login/password stay in the uncontrolled inputs so they
// resubmit automatically with the code.
// Inputs are 16px so iOS Safari doesn't zoom on focus. Full S01 styling: canvas board S01.
import { useActionState } from "react";
import Link from "next/link";
import { signIn, type LoginState } from "./actions";

const initial: LoginState = {};

export default function LoginPage() {
  const [state, action, pending] = useActionState(signIn, initial);
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 16 }}>
      <form action={action} style={{ width: "min(360px, 100%)", display: "grid", gap: 12 }}>
        <h1 style={{ font: "700 24px 'Baloo 2', system-ui", color: "#2A2120", margin: 0 }}>
          Undr<span style={{ color: "#836536" }}>Ctrl</span> Studios
        </h1>
        <label style={{ display: "grid", gap: 6, font: "600 12px Inter" }}>
          User ID
          <input name="user_login" autoComplete="username" required pattern="[a-z0-9._]{4,20}"
            autoCapitalize="none" autoCorrect="off" spellCheck={false} readOnly={state.requiresTotp}
            style={{ height: 44, fontSize: 16, padding: "0 12px", border: "1px solid #756A63", borderRadius: 6, background: state.requiresTotp ? "#EFEDE8" : "#fff" }} />
        </label>
        <label style={{ display: "grid", gap: 6, font: "600 12px Inter" }}>
          Password
          <input name="password" type="password" autoComplete="current-password" required readOnly={state.requiresTotp}
            style={{ height: 44, fontSize: 16, padding: "0 12px", border: "1px solid #756A63", borderRadius: 6, background: state.requiresTotp ? "#EFEDE8" : "#fff" }} />
        </label>
        {state.requiresTotp ? (
          <label style={{ display: "grid", gap: 6, font: "600 12px Inter" }}>
            Authentication code
            <input name="totp_code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoFocus required
              autoComplete="one-time-code"
              style={{ height: 44, fontSize: 16, padding: "0 12px", border: "1px solid #756A63", borderRadius: 6, letterSpacing: "0.2em" }} />
            <span style={{ font: "400 11.5px Inter", color: "#635B55" }}>From your authenticator app.</span>
          </label>
        ) : null}
        {state.error ? (
          <p role="alert" style={{ font: "500 12.5px Inter", color: "#8A2A20", margin: 0 }}>{state.error}</p>
        ) : null}
        <button type="submit" disabled={pending}
          style={{ height: 44, border: 0, borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 14px Inter", opacity: pending ? 0.7 : 1 }}>
          {pending ? "Signing in…" : state.requiresTotp ? "Verify code" : "Sign in"}
        </button>
        <Link href="/forgot-password" style={{ font: "500 12.5px Inter", color: "#836536" }}>
          Forgot password?
        </Link>
      </form>
    </main>
  );
}
