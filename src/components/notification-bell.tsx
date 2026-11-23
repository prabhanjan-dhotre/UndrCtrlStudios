"use client";
// NT-01: in-app bell for every signed-in user. Rows are written server-side by
// private.notify_founders/notify_user (RPCs + the pg_cron jobs in M8's migrations); this is
// purely a read/mark-read UI over the viewer's own notifications.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { markNotificationRead, markAllNotificationsRead } from "@/app/notifications/actions";

type NotificationRow = { id: number; category: string; title: string; body: string | null; link: string | null; read_at: string | null; created_at: string };

export function NotificationBell({ initial }: { initial: NotificationRow[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const unread = initial.filter((n) => !n.read_at);

  function markOne(id: number) {
    startTransition(async () => { await markNotificationRead(id); router.refresh(); });
  }
  function markAll() {
    startTransition(async () => { await markAllNotificationsRead(); router.refresh(); });
  }

  return (
    <div style={{ position: "fixed", top: 12, right: 16, zIndex: 50 }}>
      <button onClick={() => setOpen((v) => !v)} aria-label="Notifications" style={{
        width: 38, height: 38, borderRadius: "50%", border: "1px solid #DDD9D0", background: "#fff",
        cursor: "pointer", position: "relative", font: "16px Inter",
      }}>
        🔔
        {unread.length > 0 ? (
          <span style={{ position: "absolute", top: -4, right: -4, minWidth: 16, height: 16, borderRadius: 8, background: "#8A2A20", color: "#fff", font: "600 10px Inter", display: "flex", alignItems: "center", justifyContent: "center", padding: "0 3px" }}>
            {unread.length > 9 ? "9+" : unread.length}
          </span>
        ) : null}
      </button>
      {open ? (
        <div style={{ position: "absolute", top: 44, right: 0, width: 320, maxHeight: 420, overflowY: "auto", background: "#fff", border: "1px solid #DDD9D0", borderRadius: 10, boxShadow: "0 8px 24px rgba(0,0,0,0.12)", padding: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <span style={{ font: "600 12px Inter", color: "#635B55" }}>Notifications</span>
            {unread.length > 0 ? <button disabled={pending} onClick={markAll} style={linkBtn}>Mark all read</button> : null}
          </div>
          <div style={{ display: "grid", gap: 6 }}>
            {initial.map((n) => (
              <div key={n.id} style={{ padding: "8px 8px", borderRadius: 8, background: n.read_at ? "#fff" : "#FEFAF0", border: "1px solid #EFEDE8" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                  {n.link ? (
                    <Link href={n.link} onClick={() => !n.read_at && markOne(n.id)} style={{ font: "600 12.5px Inter", color: "#2A2120", textDecoration: "none", flex: 1 }}>{n.title}</Link>
                  ) : (
                    <span style={{ font: "600 12.5px Inter", color: "#2A2120", flex: 1 }}>{n.title}</span>
                  )}
                  {!n.read_at ? <button disabled={pending} onClick={() => markOne(n.id)} style={linkBtn}>Read</button> : null}
                </div>
                {n.body ? <div style={{ font: "400 12px Inter", color: "#635B55", marginTop: 2 }}>{n.body}</div> : null}
              </div>
            ))}
            {initial.length === 0 ? <p style={{ font: "400 12.5px Inter", color: "#635B55", margin: 0 }}>Nothing yet.</p> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

const linkBtn: React.CSSProperties = { background: "none", border: "none", padding: 0, font: "600 11px Inter", color: "#836536", textDecoration: "underline", cursor: "pointer" };
