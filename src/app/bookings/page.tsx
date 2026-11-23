// S05 Bookings list (M2, BK-08). Module access is RLS-gated; "New booking" shows only for
// profiles with create rights on the bookings module.
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { STATUS_LABEL, STATUS_COLOR, SHOOT_TYPE_LABEL, fmtDateTimeIST } from "@/lib/booking-ui";

export default async function BookingsPage() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: myProfiles } = await supabase.from("user_profiles").select("profile_id").eq("user_id", user.id);
  const myIds = (myProfiles ?? []).map((p) => p.profile_id);
  const { data: perms } = myIds.length
    ? await supabase.from("profile_permissions").select("can_create").eq("module", "bookings").in("profile_id", myIds)
    : { data: [] };
  const canCreate = (perms ?? []).some((p) => p.can_create);

  const { data: bookings } = await supabase
    .from("bookings")
    .select("id, booking_no, status, shoot_type, starts_at, ends_at, hold_expires_at, clients(company_name, contact_name)")
    .order("starts_at", { ascending: false })
    .limit(100);

  const rows = (bookings ?? []).map((b) => ({
    ...b,
    clientName: (b.clients as { company_name: string | null; contact_name: string } | null)?.company_name
      ?? (b.clients as { contact_name: string } | null)?.contact_name ?? "—",
  }));

  return (
    <main style={{ padding: 16, maxWidth: 1000, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/home" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Home</Link>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "10px 0 16px" }}>
        <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: 0 }}>Bookings</h1>
        {canCreate ? (
          <Link href="/bookings/new" style={{ height: 36, padding: "0 16px", display: "inline-flex", alignItems: "center", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 13px Inter" }}>
            New booking
          </Link>
        ) : null}
      </div>

      <div style={{ border: "1px solid #DDD9D0", borderRadius: 10, overflow: "hidden", background: "#FFFFFF" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead><tr style={{ background: "#EFEDE8", textAlign: "left" }}>
            {["Booking no.", "Client", "Date and time", "Shoot type", "Status", ""].map((h) => (
              <th key={h} style={{ padding: "10px 12px", font: "600 11.5px Inter", color: "#635B55", textTransform: "uppercase" }}>{h}</th>
            ))}
          </tr></thead>
          <tbody>
            {rows.map((b, i) => {
              const c = STATUS_COLOR[b.status] ?? STATUS_COLOR.enquiry;
              return (
                <tr key={b.id} style={{ borderTop: i ? "1px solid #DDD9D0" : "none" }}>
                  <td style={{ padding: "10px 12px" }}><Link href={`/bookings/${b.id}`} style={{ color: "#836536", fontWeight: 600 }}><code>{b.booking_no}</code></Link></td>
                  <td style={{ padding: "10px 12px" }}>{b.clientName}</td>
                  <td style={{ padding: "10px 12px" }}>{fmtDateTimeIST(b.starts_at)} – {fmtDateTimeIST(b.ends_at).split(", ")[1]}</td>
                  <td style={{ padding: "10px 12px" }}>{SHOOT_TYPE_LABEL[b.shoot_type] ?? b.shoot_type}</td>
                  <td style={{ padding: "10px 12px" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", height: 22, padding: "0 10px", borderRadius: 999, background: c.bg, color: c.ink, font: "600 12px Inter" }}>
                      {STATUS_LABEL[b.status] ?? b.status}
                    </span>
                    {b.status === "tentative" && b.hold_expires_at ? (
                      <div style={{ font: "400 10.5px Inter", color: "#8A4B12", marginTop: 2 }}>
                        Hold expires {fmtDateTimeIST(b.hold_expires_at)}
                      </div>
                    ) : null}
                  </td>
                  <td style={{ padding: "10px 12px" }}><Link href={`/bookings/${b.id}`} style={{ font: "600 12px Inter", color: "#836536" }}>View</Link></td>
                </tr>
              );
            })}
            {rows.length === 0 ? (
              <tr><td colSpan={6} style={{ padding: 16, color: "#635B55", textAlign: "center" }}>No bookings yet.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </main>
  );
}
