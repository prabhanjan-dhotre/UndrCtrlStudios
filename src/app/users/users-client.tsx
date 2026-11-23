"use client";
// S21 Users — client half: new-user form, per-row deactivate/reactivate and reset-password.
// A created or reset temp password is shown once, here, since no email provider is wired yet
// (D25/D30) — hand it to the person directly, same spirit as the prototype's "founders hand off".
import { useActionState, useState, useTransition } from "react";
import { createUser, resetPassword, setActive, type CreateUserState } from "./actions";

type Row = {
  id: string;
  user_login: string;
  full_name: string;
  email: string;
  mobile: string | null;
  active: boolean;
  must_change_password: boolean;
  created_at: string;
  profiles: string[];
};

const initial: CreateUserState = {};

export function UsersClient({
  initialUsers,
  profiles,
  currentUserId,
}: {
  initialUsers: Row[];
  profiles: { id: number; name: string }[];
  currentUserId: string;
}) {
  const [users, setUsers] = useState(initialUsers);
  const [state, formAction, pending] = useActionState(createUser, initial);
  const [isPending, startTransition] = useTransition();
  const [rowMsg, setRowMsg] = useState<Record<string, string>>({});

  function doSetActive(id: string, active: boolean) {
    startTransition(async () => {
      const r = await setActive(id, active);
      if (r.error) {
        setRowMsg((m) => ({ ...m, [id]: r.error! }));
      } else {
        setUsers((us) => us.map((u) => (u.id === id ? { ...u, active } : u)));
        setRowMsg((m) => ({ ...m, [id]: "" }));
      }
    });
  }

  function doReset(id: string) {
    startTransition(async () => {
      const r = await resetPassword(id);
      if (r.error) {
        setRowMsg((m) => ({ ...m, [id]: r.error! }));
      } else {
        setUsers((us) => us.map((u) => (u.id === id ? { ...u, must_change_password: true } : u)));
        setRowMsg((m) => ({ ...m, [id]: `Temp password: ${r.tempPassword}` }));
      }
    });
  }

  return (
    <main style={{ padding: 16, maxWidth: 920, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: "8px 0 16px" }}>Users</h1>

      <section style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, marginBottom: 20, background: "#FFFFFF" }}>
        <h2 style={{ font: "600 14px Inter", color: "#2A2120", margin: "0 0 10px" }}>Add user</h2>
        <form action={formAction} style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10 }}>
          <Field label="User ID" name="user_login" pattern="[a-z0-9._]{4,20}" required />
          <Field label="Full name" name="full_name" required />
          <Field label="Email" name="email" type="email" required />
          <Field label="Mobile" name="mobile" />
          <label style={{ display: "grid", gap: 6, font: "600 12px Inter" }}>
            Profile
            <select name="profile" required style={selectStyle}>
              <option value="">Select…</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.name}>{p.name}</option>
              ))}
            </select>
          </label>
          <div style={{ display: "flex", alignItems: "flex-end" }}>
            <button type="submit" disabled={pending} style={btnPrimary}>
              {pending ? "Creating…" : "Create user"}
            </button>
          </div>
        </form>
        {state.error ? <p style={{ font: "500 12.5px Inter", color: "#8A2A20", marginTop: 10 }}>{state.error}</p> : null}
        {state.tempPassword ? (
          <p style={{ font: "500 12.5px Inter", color: "#1B5E3B", marginTop: 10 }}>
            Created <strong>{state.userLogin}</strong>. Temp password (hand this off directly — no email provider yet):{" "}
            <code style={{ background: "#EFEDE8", padding: "2px 6px", borderRadius: 4 }}>{state.tempPassword}</code>
          </p>
        ) : null}
      </section>

      <div style={{ border: "1px solid #DDD9D0", borderRadius: 10, overflow: "hidden", background: "#FFFFFF" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ background: "#EFEDE8", textAlign: "left" }}>
              {["User ID", "Name", "Profile(s)", "Status", "Must change pw", "Actions"].map((h) => (
                <th key={h} style={{ padding: "10px 12px", font: "600 11.5px Inter", color: "#635B55", textTransform: "uppercase" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} style={{ borderTop: "1px solid #DDD9D0" }}>
                <td style={cellStyle}><code>{u.user_login}</code></td>
                <td style={cellStyle}>{u.full_name}<div style={{ color: "#635B55", fontSize: 11.5 }}>{u.email}</div></td>
                <td style={cellStyle}>{u.profiles.join(", ") || "—"}</td>
                <td style={cellStyle}>
                  <span style={{ color: u.active ? "#1B5E3B" : "#8A2A20", fontWeight: 600 }}>
                    {u.active ? "Active" : "Deactivated"}
                  </span>
                </td>
                <td style={cellStyle}>{u.must_change_password ? "Yes" : "—"}</td>
                <td style={{ ...cellStyle, display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button disabled={isPending} onClick={() => doReset(u.id)} style={btnSecondary}>Reset password</button>
                  {u.id !== currentUserId ? (
                    <button disabled={isPending} onClick={() => doSetActive(u.id, !u.active)} style={btnSecondary}>
                      {u.active ? "Deactivate" : "Reactivate"}
                    </button>
                  ) : null}
                  {rowMsg[u.id] ? (
                    <div style={{ width: "100%", font: "500 11.5px Inter", color: rowMsg[u.id].startsWith("Temp") ? "#1B5E3B" : "#8A2A20" }}>
                      {rowMsg[u.id]}
                    </div>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p style={{ font: "400 11.5px Inter", color: "#635B55", marginTop: 10 }}>
        Accounts are deactivated, never deleted (AU-05). The last active Super Admin can&apos;t be
        deactivated — at least two founders must hold the role.
      </p>
    </main>
  );
}

function Field({ label, name, type = "text", required, pattern }: { label: string; name: string; type?: string; required?: boolean; pattern?: string }) {
  return (
    <label style={{ display: "grid", gap: 6, font: "600 12px Inter" }}>
      {label}
      <input name={name} type={type} required={required} pattern={pattern}
        style={{ height: 38, fontSize: 14, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6 }} />
    </label>
  );
}

const selectStyle: React.CSSProperties = { height: 38, fontSize: 14, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, background: "#fff" };
const cellStyle: React.CSSProperties = { padding: "10px 12px", verticalAlign: "top" };
const btnPrimary: React.CSSProperties = { height: 38, padding: "0 16px", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 13px Inter", cursor: "pointer" };
const btnSecondary: React.CSSProperties = { height: 30, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 11.5px Inter", cursor: "pointer" };
