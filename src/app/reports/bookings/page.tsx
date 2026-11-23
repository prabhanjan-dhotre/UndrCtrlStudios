// NT-07 P0: "Bookings: hours booked... by shoot type, by client, repeat versus new" (PRD §15).
// "Hours available" needs a studio operating-hours figure that doesn't exist in Settings yet —
// rather than guess one, this reports hours booked and its breakdowns only, honestly scoped.
// A plain GET form (no client JS) since a date range is the only input.
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { SHOOT_TYPE_LABEL } from "@/lib/booking-ui";

function startOfMonth(d: Date): string { return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10); }
function endOfMonth(d: Date): string { return new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10); }

export default async function BookingsReportPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const { from: fromParam, to: toParam } = await searchParams;
  const now = new Date();
  const from = fromParam || startOfMonth(now);
  const to = toParam || endOfMonth(now);

  const supabase = await supabaseServer();
  const { data: bookings } = await supabase
    .from("bookings")
    .select("id, shoot_type, starts_at, ends_at, status, client_id, clients(company_name, contact_name)")
    .in("status", ["confirmed", "in_progress", "shoot_completed", "payment_completed"])
    .gte("starts_at", `${from}T00:00:00+05:30`)
    .lte("starts_at", `${to}T23:59:59+05:30`);

  const rows = bookings ?? [];
  const hoursOf = (b: { starts_at: string; ends_at: string }) => (new Date(b.ends_at).getTime() - new Date(b.starts_at).getTime()) / 3_600_000;
  const totalHours = rows.reduce((s, b) => s + hoursOf(b), 0);

  const byShootType = new Map<string, number>();
  for (const b of rows) byShootType.set(b.shoot_type, (byShootType.get(b.shoot_type) ?? 0) + hoursOf(b));

  const byClient = new Map<number, { label: string; hours: number; count: number }>();
  for (const b of rows) {
    const label = (b.clients as { company_name: string | null; contact_name: string } | null)?.company_name
      ?? (b.clients as { contact_name: string } | null)?.contact_name ?? "—";
    const cur = byClient.get(b.client_id) ?? { label, hours: 0, count: 0 };
    cur.hours += hoursOf(b);
    cur.count += 1;
    byClient.set(b.client_id, cur);
  }

  // Repeat vs new: a client counts as "repeat" if they have any booking in this set created
  // before their first booking in the range... simplified here to "more than one booking in
  // range or any confirmed+ booking before the range start".
  const clientIds = [...byClient.keys()];
  const { data: priorBookings } = clientIds.length
    ? await supabase.from("bookings").select("client_id").in("client_id", clientIds).lt("starts_at", `${from}T00:00:00+05:30`)
      .in("status", ["confirmed", "in_progress", "shoot_completed", "payment_completed"])
    : { data: [] };
  const hasPrior = new Set((priorBookings ?? []).map((b) => b.client_id));
  let repeatHours = 0, newHours = 0;
  for (const [clientId, info] of byClient) {
    if (hasPrior.has(clientId) || info.count > 1) repeatHours += info.hours; else newHours += info.hours;
  }

  return (
    <main style={{ padding: 16, maxWidth: 820, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/home" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Home</Link>
      <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: "10px 0 16px" }}>Bookings report</h1>

      <form method="get" style={{ display: "flex", gap: 10, marginBottom: 16, alignItems: "flex-end" }}>
        <label style={labelStyle}>From<input type="date" name="from" defaultValue={from} style={inputStyle} /></label>
        <label style={labelStyle}>To<input type="date" name="to" defaultValue={to} style={inputStyle} /></label>
        <button type="submit" style={btnPrimary}>Update</button>
        <a href={`/reports/bookings/export?from=${from}&to=${to}`} style={btnSecondary as React.CSSProperties}>Export CSV</a>
      </form>

      <Section title="Hours booked (confirmed and beyond)">
        <div style={{ font: "700 28px Inter", color: "#2A2120" }}>{totalHours.toFixed(1)} hrs</div>
        <p style={{ font: "400 11.5px Inter", color: "#635B55", marginTop: 4 }}>
          Utilization against hours available isn't shown — no studio operating-hours setting exists yet to divide by.
        </p>
      </Section>

      <Section title="By shoot type">
        <div style={{ display: "grid", gap: 4 }}>
          {[...byShootType.entries()].sort((a, b) => b[1] - a[1]).map(([type, hours]) => (
            <Row key={type} label={SHOOT_TYPE_LABEL[type] ?? type} value={`${hours.toFixed(1)} hrs`} />
          ))}
        </div>
      </Section>

      <Section title="Repeat vs new clients">
        <Row label="Repeat clients" value={`${repeatHours.toFixed(1)} hrs`} />
        <Row label="New clients" value={`${newHours.toFixed(1)} hrs`} />
      </Section>

      <Section title="By client">
        <div style={{ display: "grid", gap: 4 }}>
          {[...byClient.entries()].sort((a, b) => b[1].hours - a[1].hours).map(([clientId, info]) => (
            <Row key={clientId} label={info.label} value={`${info.hours.toFixed(1)} hrs (${info.count} booking${info.count === 1 ? "" : "s"})`} />
          ))}
          {byClient.size === 0 ? <p style={{ font: "400 13px Inter", color: "#635B55" }}>No bookings in this range.</p> : null}
        </div>
      </Section>
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div style={{ display: "flex", justifyContent: "space-between", font: "400 13px Inter", padding: "3px 0" }}><span>{label}</span><span style={{ fontWeight: 600 }}>{value}</span></div>;
}
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, background: "#fff", marginBottom: 14 }}>
      <h2 style={{ font: "600 13px Inter", color: "#635B55", textTransform: "uppercase", letterSpacing: "0.03em", margin: "0 0 8px" }}>{title}</h2>
      {children}
    </section>
  );
}
const labelStyle: React.CSSProperties = { display: "grid", gap: 4, font: "600 11.5px Inter" };
const inputStyle: React.CSSProperties = { height: 36, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, fontSize: 13 };
const btnPrimary: React.CSSProperties = { height: 36, padding: "0 16px", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 13px Inter", cursor: "pointer" };
const btnSecondary: React.CSSProperties = { height: 36, padding: "0 16px", display: "inline-flex", alignItems: "center", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 13px Inter", textDecoration: "none" };
