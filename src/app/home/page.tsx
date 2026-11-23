// Home — M2's "next 10 days" view (BK-08) plus navigation. Full S03 styling (KPI cards,
// Needs-attention feed) lands with a later design pass; this covers the functional core: what's
// coming up, grouped by day, status-colored, linking straight to each booking.
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { signOut } from "@/app/login/actions";
import { STATUS_LABEL, STATUS_COLOR, SHOOT_TYPE_LABEL, fmtTimeIST } from "@/lib/booking-ui";

export default async function HomePage() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = user
    ? await supabase.from("app_users").select("full_name, user_login").eq("id", user.id).maybeSingle()
    : { data: null };
  const { data: myProfiles } = user
    ? await supabase.from("user_profiles").select("profiles(name)").eq("user_id", user.id)
    : { data: null };
  const isSuperAdmin = (myProfiles ?? []).some((r) => (r.profiles as { name: string } | null)?.name === "Super Admin");

  const now = new Date();
  const tenDaysOut = new Date(now.getTime() + 10 * 24 * 60 * 60_000);
  const { data: upcoming } = user
    ? await supabase
        .from("bookings")
        .select("id, booking_no, status, shoot_type, starts_at, ends_at, clients(company_name, contact_name)")
        .in("status", ["enquiry", "tentative", "confirmed", "in_progress"])
        .gte("starts_at", now.toISOString())
        .lte("starts_at", tenDaysOut.toISOString())
        .order("starts_at")
    : { data: [] };

  // LD-03: follow-ups due or overdue, oldest due date first — open leads only.
  const { data: dueLeads } = user
    ? await supabase
        .from("leads")
        .select("id, name, company, next_follow_up_at")
        .eq("active", true)
        .not("status", "in", "(converted,lost)")
        .not("next_follow_up_at", "is", null)
        .lte("next_follow_up_at", now.toISOString())
        .order("next_follow_up_at")
    : { data: [] };

  // CT-07: contracts not yet Signed/Waived/Void whose booking shoots within 24h.
  const in24h = new Date(now.getTime() + 24 * 60 * 60_000);
  const { data: unsignedRows } = user
    ? await supabase
        .from("contracts")
        .select("id, contract_no, status, bookings(booking_no, starts_at, status, clients(company_name, contact_name))")
        .not("status", "in", "(signed,waived,void)")
    : { data: [] };
  const unsignedSoon = (unsignedRows ?? [])
    .map((c) => ({ ...c, booking: c.bookings as unknown as { booking_no: string; starts_at: string; status: string; clients: { company_name: string | null; contact_name: string } | null } }))
    .filter((c) => c.booking && !["cancelled", "no_show"].includes(c.booking.status) && new Date(c.booking.starts_at) >= now && new Date(c.booking.starts_at) <= in24h);

  // PM-04: permits Needed but not Received whose booking shoots within 48h.
  const in48h = new Date(now.getTime() + 48 * 60 * 60_000);
  const { data: permitRows } = user
    ? await supabase
        .from("permits")
        .select("id, permit_type, booking_id, bookings(booking_no, starts_at, status, clients(company_name, contact_name))")
        .eq("needed", "yes")
        .neq("status", "received")
    : { data: [] };
  const permitsDueSoon = (permitRows ?? [])
    .map((p) => ({ ...p, booking: p.bookings as unknown as { booking_no: string; starts_at: string; status: string; clients: { company_name: string | null; contact_name: string } | null } }))
    .filter((p) => p.booking && !["cancelled", "no_show"].includes(p.booking.status) && new Date(p.booking.starts_at) >= now && new Date(p.booking.starts_at) <= in48h);

  const byDay = new Map<string, typeof upcoming>();
  for (const b of upcoming ?? []) {
    const day = new Date(b.starts_at).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
    byDay.set(day, [...(byDay.get(day) ?? []), b]);
  }

  return (
    <main style={{ padding: 16, maxWidth: 760, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
        <div>
          <h1 style={{ font: "700 22px 'Baloo 2', system-ui", color: "#2A2120", margin: 0 }}>
            Undr<span style={{ color: "#836536" }}>Ctrl</span> Studios
          </h1>
          <p style={{ font: "400 13px Inter", color: "#635B55", margin: "2px 0 0" }}>
            {me?.full_name ?? user?.email}{me ? <span> ({me.user_login})</span> : null}
          </p>
        </div>
        <nav style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <NavLink href="/calendar">Calendar</NavLink>
          <NavLink href="/bookings">Bookings</NavLink>
          <NavLink href="/leads">Leads</NavLink>
          <NavLink href="/clients">Clients</NavLink>
          <NavLink href="/invoices">Invoices</NavLink>
          <NavLink href="/payments">Payments</NavLink>
          <NavLink href="/accounts">Accounts</NavLink>
          <NavLink href="/contracts">Contracts</NavLink>
          <NavLink href="/assets">Assets</NavLink>
          <NavLink href="/maintenance">Maintenance</NavLink>
          <NavLink href="/reports">Reports</NavLink>
          {isSuperAdmin ? <NavLink href="/audit-log">Audit log</NavLink> : null}
          {isSuperAdmin ? <NavLink href="/backup">Backup</NavLink> : null}
          <NavLink href="/settings">Settings</NavLink>
          {isSuperAdmin ? <NavLink href="/users">Users</NavLink> : null}
          <NavLink href="/profile">My profile</NavLink>
        </nav>
      </div>

      {(dueLeads ?? []).length > 0 ? (
        <section style={{ border: "1px solid #F3D9D5", borderRadius: 10, padding: 16, background: "#FCF3F2", marginBottom: 16 }}>
          <h2 style={{ font: "600 14px Inter", color: "#8A2A20", margin: "0 0 10px" }}>Follow-ups due ({(dueLeads ?? []).length})</h2>
          <div style={{ display: "grid", gap: 6 }}>
            {(dueLeads ?? []).map((l) => (
              <Link key={l.id} href={`/leads/${l.id}`} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", border: "1px solid #F3D9D5", borderRadius: 8, textDecoration: "none", color: "inherit", background: "#fff" }}>
                <span style={{ font: "600 12.5px Inter", color: "#2A2120", flex: 1 }}>{l.name}{l.company ? ` — ${l.company}` : ""}</span>
                <span style={{ font: "500 11.5px Inter", color: "#8A2A20" }}>
                  due {new Date(l.next_follow_up_at!).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {unsignedSoon.length > 0 ? (
        <section style={{ border: "1px solid #F3D9D5", borderRadius: 10, padding: 16, background: "#FCF3F2", marginBottom: 16 }}>
          <h2 style={{ font: "600 14px Inter", color: "#8A2A20", margin: "0 0 10px" }}>Unsigned contracts, shooting within 24h ({unsignedSoon.length})</h2>
          <div style={{ display: "grid", gap: 6 }}>
            {unsignedSoon.map((c) => (
              <Link key={c.id} href={`/contracts/${c.id}`} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", border: "1px solid #F3D9D5", borderRadius: 8, textDecoration: "none", color: "inherit", background: "#fff" }}>
                <code style={{ fontSize: 12 }}>{c.contract_no}</code>
                <span style={{ font: "500 12.5px Inter", color: "#2A2120", flex: 1 }}>{c.booking.clients?.company_name ?? c.booking.clients?.contact_name}</span>
                <span style={{ font: "500 11.5px Inter", color: "#8A2A20" }}>{fmtTimeIST(c.booking.starts_at)}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {permitsDueSoon.length > 0 ? (
        <section style={{ border: "1px solid #F7E3C9", borderRadius: 10, padding: 16, background: "#FEFAF0", marginBottom: 16 }}>
          <h2 style={{ font: "600 14px Inter", color: "#8A4B12", margin: "0 0 10px" }}>Permits not received, shooting within 48h ({permitsDueSoon.length})</h2>
          <div style={{ display: "grid", gap: 6 }}>
            {permitsDueSoon.map((p) => (
              <Link key={p.id} href={`/bookings/${p.booking_id}`} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", border: "1px solid #F7E3C9", borderRadius: 8, textDecoration: "none", color: "inherit", background: "#fff" }}>
                <span style={{ font: "500 12.5px Inter", color: "#2A2120", flex: 1 }}>{p.booking.clients?.company_name ?? p.booking.clients?.contact_name} — {p.permit_type}</span>
                <span style={{ font: "500 11.5px Inter", color: "#8A4B12" }}>{fmtTimeIST(p.booking.starts_at)}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, background: "#FFFFFF" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
          <h2 style={{ font: "600 14px Inter", color: "#2A2120", margin: 0 }}>Next 10 days</h2>
          <Link href="/bookings/new" style={{ height: 32, padding: "0 14px", display: "inline-flex", alignItems: "center", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 12.5px Inter" }}>
            New booking
          </Link>
        </div>
        {byDay.size === 0 ? (
          <p style={{ font: "400 13px Inter", color: "#635B55" }}>Nothing booked in the next 10 days.</p>
        ) : (
          [...byDay.entries()].map(([day, items]) => (
            <div key={day} style={{ marginBottom: 14 }}>
              <div style={{ font: "600 11px Inter", color: "#635B55", textTransform: "uppercase", letterSpacing: "0.03em", marginBottom: 6 }}>{day}</div>
              <div style={{ display: "grid", gap: 6 }}>
                {(items ?? []).map((b) => {
                  const c = STATUS_COLOR[b.status] ?? STATUS_COLOR.enquiry;
                  const clientName = (b.clients as { company_name: string | null; contact_name: string } | null)?.company_name
                    ?? (b.clients as { contact_name: string } | null)?.contact_name ?? "—";
                  return (
                    <Link key={b.id} href={`/bookings/${b.id}`} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 10px", border: "1px solid #DDD9D0", borderRadius: 8, textDecoration: "none", color: "inherit" }}>
                      <span style={{ font: "600 12.5px Inter", color: "#2A2120", minWidth: 110 }}>{fmtTimeIST(b.starts_at)} – {fmtTimeIST(b.ends_at)}</span>
                      <span style={{ font: "500 12.5px Inter", color: "#2A2120", flex: 1 }}>{clientName}</span>
                      <span style={{ font: "400 11.5px Inter", color: "#635B55" }}>{SHOOT_TYPE_LABEL[b.shoot_type] ?? b.shoot_type}</span>
                      <span style={{ display: "inline-flex", alignItems: "center", height: 20, padding: "0 8px", borderRadius: 999, background: c.bg, color: c.ink, font: "600 11px Inter" }}>
                        {STATUS_LABEL[b.status] ?? b.status}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </section>

      <form action={signOut} style={{ marginTop: 16 }}>
        <button style={{ height: 38, padding: "0 16px", border: "1px solid #756A63", borderRadius: 6, background: "#fff", font: "600 13px Inter", color: "#2A2120" }}>
          Sign out
        </button>
      </form>
    </main>
  );
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} style={{ font: "600 13px Inter", color: "#836536" }}>{children}</Link>;
}
