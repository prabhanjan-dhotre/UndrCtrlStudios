// NT-07: bookings report export (CSV).
import { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { csvResponse } from "@/lib/csv";
import { SHOOT_TYPE_LABEL, fmtDateIST } from "@/lib/booking-ui";

export async function GET(req: NextRequest) {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const url = new URL(req.url);
  const from = url.searchParams.get("from") ?? new Date().toISOString().slice(0, 10);
  const to = url.searchParams.get("to") ?? new Date().toISOString().slice(0, 10);

  const { data: rows } = await supabase
    .from("bookings")
    .select("booking_no, shoot_type, starts_at, ends_at, status, clients(company_name, contact_name)")
    .in("status", ["confirmed", "in_progress", "shoot_completed", "payment_completed"])
    .gte("starts_at", `${from}T00:00:00+05:30`)
    .lte("starts_at", `${to}T23:59:59+05:30`)
    .order("starts_at");

  const header = ["Booking No", "Date", "Shoot Type", "Client", "Status", "Hours"];
  const body = (rows ?? []).map((b) => {
    const client = b.clients as { company_name: string | null; contact_name: string } | null;
    const hours = (new Date(b.ends_at).getTime() - new Date(b.starts_at).getTime()) / 3_600_000;
    return [b.booking_no, fmtDateIST(b.starts_at), SHOOT_TYPE_LABEL[b.shoot_type] ?? b.shoot_type, client?.company_name ?? client?.contact_name ?? "—", b.status, hours.toFixed(1)];
  });

  return csvResponse("bookings-report.csv", [header, ...body]);
}
