// Ticket detail: timeline (MT-02), assign/progress/resolve/close (MT-01..MT-05).
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { TicketDetailClient } from "./ticket-detail-client";

export default async function TicketDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ticketId = Number(id);
  if (!Number.isFinite(ticketId)) notFound();

  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: ticket } = await supabase
    .from("maintenance_tickets")
    .select(`id, ticket_no, title, description, photo_paths, priority, trigger, status, expected_date,
      cost_estimate_paise, final_cost_paise, bill_path, created_at,
      assets(id, asset_tag, name), vendors(id, name, trade, phone), expense_id`)
    .eq("id", ticketId).maybeSingle();
  if (!ticket) notFound();

  const { data: events } = await supabase
    .from("maintenance_ticket_events")
    .select("id, from_status, to_status, note, created_at, app_users(full_name)")
    .eq("ticket_id", ticketId)
    .order("created_at");

  const { data: vendors } = await supabase.from("vendors").select("id, name, trade").eq("active", true).order("name");

  const { data: myProfiles } = await supabase.from("user_profiles").select("profiles(name)").eq("user_id", user.id);
  const isManagerOrAbove = (myProfiles ?? []).some((r) => {
    const n = (r.profiles as { name: string } | null)?.name;
    return n === "Super Admin" || n === "Studio Manager";
  });

  return (
    <TicketDetailClient
      ticket={{ ...ticket, photo_paths: (ticket.photo_paths as unknown as string[]) ?? [] }}
      events={(events ?? []).map((e) => ({ ...e, authorName: (e.app_users as { full_name: string } | null)?.full_name ?? null }))}
      vendors={vendors ?? []}
      isManagerOrAbove={isManagerOrAbove}
    />
  );
}
