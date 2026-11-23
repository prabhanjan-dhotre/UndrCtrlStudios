// S04 Calendar — Day view, one lane per set (BK-08, D23). Two different parties can shoot on
// two different sets at once — this is exactly what the lanes show. Bars are positioned by the
// real booking.starts_at/ends_at, not the buffered booking_sets.period (the buffer matters for
// availability math, not for what a person wants to see on the grid). Week/Month views and
// drag-to-reschedule (BK-14, P1) are deferred.
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { STATUS_COLOR, SHOOT_TYPE_LABEL, fmtDateIST } from "@/lib/booking-ui";

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const ROW_WIDTH = 1440; // px, 60px per hour

function istDayRangeUtc(dateStr: string): { start: Date; end: Date } {
  // dateStr is a YYYY-MM-DD IST calendar day; IST is UTC+5:30 with no DST.
  const start = new Date(`${dateStr}T00:00:00+05:30`);
  const end = new Date(start.getTime() + 24 * 60 * 60_000);
  return { start, end };
}
function hourFractionIST(iso: string, dayStart: Date): number {
  const ms = new Date(iso).getTime() - dayStart.getTime();
  return Math.max(0, Math.min(24, ms / 3_600_000));
}
function addDays(dateStr: string, n: number): string {
  const d = new Date(`${dateStr}T00:00:00+05:30`);
  d.setUTCDate(d.getUTCDate() + n);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
function todayIST(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const sp = await searchParams;
  const date = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : todayIST();
  const { start, end } = istDayRangeUtc(date);

  const supabase = await supabaseServer();
  const { data: sets } = await supabase.from("sets").select("id, name").eq("active", true).eq("bookable", true).order("sort_order");

  const { data: rows } = await supabase
    .from("booking_sets")
    .select("set_id, kind, reason, period, bookings(id, booking_no, status, shoot_type, starts_at, ends_at, clients(company_name, contact_name))")
    .eq("blocks", true)
    .overlaps("period", `[${start.toISOString()},${end.toISOString()})`);

  type Event = { setId: number; kind: string; label: string; sub: string; left: number; width: number; statusKey: string; href?: string };
  const events: Event[] = [];
  for (const r of rows ?? []) {
    const booking = r.bookings as { id: number; booking_no: string; status: string; shoot_type: string; starts_at: string; ends_at: string; clients: { company_name: string | null; contact_name: string } | null } | null;
    if (r.kind === "booking" && booking) {
      const left = hourFractionIST(booking.starts_at, start) * (ROW_WIDTH / 24);
      const right = hourFractionIST(booking.ends_at, start) * (ROW_WIDTH / 24);
      const clientName = booking.clients?.company_name ?? booking.clients?.contact_name ?? "—";
      events.push({
        setId: r.set_id, kind: "booking", label: clientName,
        sub: `${booking.booking_no} · ${SHOOT_TYPE_LABEL[booking.shoot_type] ?? booking.shoot_type}`,
        left, width: Math.max(right - left, 10), statusKey: booking.status, href: `/bookings/${booking.id}`,
      });
    } else if (r.kind !== "booking") {
      // period is a raw Postgres range string like ["2026-11-18 09:00:00+00",...)
      const m = /"([^"]+)","?([^",)\]]+)"?[)\]]/.exec(String(r.period));
      const pStart = m ? new Date(m[1]) : start;
      const pEnd = m ? new Date(m[2]) : end;
      const left = hourFractionIST(pStart.toISOString(), start) * (ROW_WIDTH / 24);
      const right = hourFractionIST(pEnd.toISOString(), start) * (ROW_WIDTH / 24);
      events.push({
        setId: r.set_id, kind: r.kind, label: r.kind === "founder_block" ? "Founder block" : "Maintenance",
        sub: r.reason ?? "", left, width: Math.max(right - left, 10), statusKey: "blocked",
      });
    }
  }

  return (
    <main style={{ padding: 16, maxWidth: 1480, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/home" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Home</Link>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "10px 0 16px", flexWrap: "wrap", gap: 10 }}>
        <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: 0 }}>Calendar — {fmtDateIST(start.toISOString())}</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <NavLink href={`/calendar?date=${addDays(date, -1)}`}>← Prev</NavLink>
          <NavLink href={`/calendar?date=${todayIST()}`}>Today</NavLink>
          <NavLink href={`/calendar?date=${addDays(date, 1)}`}>Next →</NavLink>
          <Link href="/bookings/new" style={{ height: 32, padding: "0 14px", display: "inline-flex", alignItems: "center", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 12.5px Inter" }}>
            New booking
          </Link>
        </div>
      </div>

      <div style={{ overflowX: "auto", border: "1px solid #DDD9D0", borderRadius: 10, background: "#fff" }}>
        <div style={{ minWidth: 120 + ROW_WIDTH }}>
          <div style={{ display: "flex", borderBottom: "1px solid #DDD9D0", background: "#EFEDE8" }}>
            <div style={{ width: 120, flexShrink: 0 }} />
            <div style={{ position: "relative", width: ROW_WIDTH, height: 28 }}>
              {HOURS.map((h) => (
                <div key={h} style={{ position: "absolute", left: (h / 24) * ROW_WIDTH, font: "500 10.5px Inter", color: "#635B55", top: 6 }}>
                  {h === 0 ? "12 AM" : h < 12 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`}
                </div>
              ))}
            </div>
          </div>
          {(sets ?? []).map((s) => (
            <div key={s.id} style={{ display: "flex", borderBottom: "1px solid #EFEDE8" }}>
              <div style={{ width: 120, flexShrink: 0, padding: "10px 10px", font: "600 12px Inter", color: "#2A2120", display: "flex", alignItems: "center" }}>{s.name}</div>
              <div style={{ position: "relative", width: ROW_WIDTH, height: 56, backgroundImage: "repeating-linear-gradient(to right, #EFEDE8 0, #EFEDE8 1px, transparent 1px, transparent 60px)" }}>
                {events.filter((e) => e.setId === s.id).map((e, i) => {
                  const colors = e.kind === "booking" ? (STATUS_COLOR[e.statusKey] ?? STATUS_COLOR.enquiry) : { bg: "#E7E4DD", ink: "#635B55" };
                  const content = (
                    <div style={{ position: "absolute", left: e.left, width: e.width, top: 6, bottom: 6, borderRadius: 6, background: colors.bg, color: colors.ink, padding: "4px 8px", overflow: "hidden", border: e.kind !== "booking" ? "1px dashed #9A938C" : "none", boxSizing: "border-box" }}>
                      <div style={{ font: "600 11px Inter", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{e.label}</div>
                      <div style={{ font: "400 10px Inter", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{e.sub}</div>
                    </div>
                  );
                  return e.href ? <Link key={i} href={e.href} style={{ textDecoration: "none", color: "inherit" }}>{content}</Link> : <div key={i}>{content}</div>;
                })}
              </div>
            </div>
          ))}
          {(sets ?? []).length === 0 ? <div style={{ padding: 16, color: "#635B55" }}>No bookable sets configured.</div> : null}
        </div>
      </div>
      <p style={{ font: "400 11.5px Inter", color: "#635B55", marginTop: 10 }}>
        Each lane is an independent set — two parties can shoot at the same time on different sets (D23). Week/Month views and drag-to-reschedule are a follow-up.
      </p>
    </main>
  );
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} style={{ height: 32, padding: "0 12px", display: "inline-flex", alignItems: "center", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 12.5px Inter", textDecoration: "none" }}>{children}</Link>;
}
