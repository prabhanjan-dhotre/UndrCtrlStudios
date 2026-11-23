// Asset detail: edit, photo/bill (AS-04), and full repair history + total spend (MT-07).
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { AssetDetailClient } from "./asset-detail-client";

export default async function AssetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const assetId = Number(id);
  if (!Number.isFinite(assetId)) notFound();

  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: asset } = await supabase
    .from("assets")
    .select(`id, asset_tag, name, category, tracking_mode, quantity, location, purchase_date, purchase_value_paise,
      vendor, purchase_bill_path, warranty_end, serial_number, condition, photo_path, next_service_due, notes, active`)
    .eq("id", assetId).maybeSingle();
  if (!asset) notFound();

  const { data: tickets } = await supabase
    .from("maintenance_tickets")
    .select("id, ticket_no, title, status, priority, final_cost_paise, created_at")
    .eq("asset_id", assetId)
    .order("created_at", { ascending: false });

  const { data: myProfiles } = await supabase.from("user_profiles").select("profile_id").eq("user_id", user.id);
  const myProfileIds = (myProfiles ?? []).map((p) => p.profile_id);
  const { data: perms } = myProfileIds.length
    ? await supabase.from("profile_permissions").select("can_update").eq("module", "assets").in("profile_id", myProfileIds)
    : { data: [] };
  const canEdit = (perms ?? []).some((p) => p.can_update);

  return <AssetDetailClient asset={asset} tickets={tickets ?? []} canEdit={canEdit} />;
}
