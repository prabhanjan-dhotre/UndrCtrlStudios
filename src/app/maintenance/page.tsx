// S-Maintenance (M7, PRD §12). Any staff can report (Front Desk included per the permission
// matrix); assigning a vendor and closing are manager-gated in the actions layer.
import { supabaseServer } from "@/lib/supabase/server";
import { MaintenanceClient } from "./maintenance-client";

export default async function MaintenancePage() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: rows } = await supabase
    .from("maintenance_tickets")
    .select("id, ticket_no, title, status, priority, trigger, created_at, assets(name), vendors(name)")
    .order("created_at", { ascending: false });

  const { data: assets } = await supabase.from("assets").select("id, asset_tag, name").eq("active", true).order("asset_tag");
  const { data: sets } = await supabase.from("sets").select("id, name").eq("active", true).order("sort_order");

  const tickets = (rows ?? []).map((t) => ({
    ...t, assetName: (t.assets as { name: string } | null)?.name ?? null, vendorName: (t.vendors as { name: string } | null)?.name ?? null,
  }));

  return <MaintenanceClient initialTickets={tickets} assets={assets ?? []} sets={sets ?? []} />;
}
