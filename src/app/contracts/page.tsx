// S-Contracts (M6, PRD §9). CT-07's "unsigned 24h before the shoot" surfaces first since those
// are the ones someone needs to act on.
import { supabaseServer } from "@/lib/supabase/server";
import { ContractsClient } from "./contracts-client";

export default async function ContractsPage() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: rows } = await supabase
    .from("contracts")
    .select("id, contract_no, status, booking_id, created_at, bookings(booking_no, starts_at, status, clients(company_name, contact_name))")
    .order("created_at", { ascending: false });

  const contracts = (rows ?? []).map((c) => {
    const booking = c.bookings as unknown as { booking_no: string; starts_at: string; status: string; clients: { company_name: string | null; contact_name: string } | null };
    return {
      ...c, bookingNo: booking?.booking_no ?? null, startsAt: booking?.starts_at ?? null,
      clientLabel: booking?.clients?.company_name ?? booking?.clients?.contact_name ?? "—",
    };
  });

  return <ContractsClient initialContracts={contracts} />;
}
