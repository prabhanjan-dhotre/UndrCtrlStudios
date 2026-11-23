// NT-07 reports hub. P&L/revenue/ageing/GST already live in Accounts (M5); this links out to
// everything rather than duplicating it.
import { supabaseServer } from "@/lib/supabase/server";
import Link from "next/link";

export default async function ReportsPage() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: myProfiles } = user ? await supabase.from("user_profiles").select("profiles(name)").eq("user_id", user.id) : { data: [] };
  const isSuperAdmin = (myProfiles ?? []).some((r) => (r.profiles as { name: string } | null)?.name === "Super Admin");

  return (
    <main style={{ padding: 16, maxWidth: 640, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/home" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Home</Link>
      <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: "10px 0 16px" }}>Reports</h1>
      <div style={{ display: "grid", gap: 8 }}>
        <ReportLink href="/reports/bookings" title="Bookings" subtitle="Hours booked by shoot type, by client, repeat vs new" />
        <ReportLink href="/accounts" title="P&L, revenue, ageing, GST register" subtitle="Accounts module — monthly P&L, outstanding ageing, GST sales register, expense register" />
        {isSuperAdmin ? <ReportLink href="/audit-log" title="Audit log" subtitle="Search by user, record and date (Super Admin)" /> : null}
      </div>
      <p style={{ font: "400 11.5px Inter", color: "#635B55", marginTop: 16 }}>
        Not yet built (P1): leads funnel by source, repair spend by asset/vendor, pending permits and unsigned contracts for the next 7 days.
      </p>
    </main>
  );
}

function ReportLink({ href, title, subtitle }: { href: string; title: string; subtitle: string }) {
  return (
    <Link href={href} style={{ display: "block", padding: "12px 14px", border: "1px solid #DDD9D0", borderRadius: 10, background: "#fff", textDecoration: "none", color: "inherit" }}>
      <div style={{ font: "600 14px Inter", color: "#2A2120" }}>{title}</div>
      <div style={{ font: "400 12px Inter", color: "#635B55", marginTop: 2 }}>{subtitle}</div>
    </Link>
  );
}
