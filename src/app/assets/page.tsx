// S-Assets (M7, PRD §11). AS-05 search/filter lives client-side (the register is small enough);
// AS-06 export is a CSV link, same no-new-dependency approach as the M5 Accounts exports.
import { supabaseServer } from "@/lib/supabase/server";
import { AssetsClient } from "./assets-client";

export default async function AssetsPage() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: myProfiles } = await supabase.from("user_profiles").select("profile_id").eq("user_id", user.id);
  const myProfileIds = (myProfiles ?? []).map((p) => p.profile_id);
  const { data: perms } = myProfileIds.length
    ? await supabase.from("profile_permissions").select("can_create").eq("module", "assets").in("profile_id", myProfileIds)
    : { data: [] };
  const canCreate = (perms ?? []).some((p) => p.can_create);

  const { data: rows } = await supabase
    .from("assets")
    .select("id, asset_tag, name, category, tracking_mode, quantity, location, condition, warranty_end, active")
    .order("asset_tag");

  const now = new Date();
  const in30 = new Date(now.getTime() + 30 * 24 * 60 * 60_000);
  const warrantyDueSoon = (rows ?? []).filter((a) => a.warranty_end && new Date(a.warranty_end) >= now && new Date(a.warranty_end) <= in30);

  return <AssetsClient initialAssets={rows ?? []} canCreate={canCreate} warrantyDueSoon={warrantyDueSoon} />;
}
