// CT-01 Template manager — one current template per shoot type, with full version history.
// Editing never updates a row; it inserts the next version and flips is_current, which is what
// actually backs CT-06 (a contract keeps its own frozen_body regardless of later template edits).
import { supabaseServer } from "@/lib/supabase/server";
import { TemplatesClient } from "./templates-client";

const SHOOT_TYPES = ["still", "video", "video_stills", "podcast", "other"];

export default async function ContractTemplatesPage() {
  const supabase = await supabaseServer();
  const { data: rows } = await supabase
    .from("contract_templates")
    .select("id, shoot_type, version, title, body, is_current, created_at")
    .in("shoot_type", SHOOT_TYPES)
    .order("shoot_type")
    .order("version", { ascending: false });

  const { data: { user } } = await supabase.auth.getUser();
  const { data: myProfiles } = user ? await supabase.from("user_profiles").select("profiles(name)").eq("user_id", user.id) : { data: [] };
  const canEdit = (myProfiles ?? []).some((r) => {
    const n = (r.profiles as { name: string } | null)?.name;
    return n === "Super Admin" || n === "Studio Manager";
  });

  return <TemplatesClient byShootType={SHOOT_TYPES.map((t) => ({ shootType: t, versions: (rows ?? []).filter((r) => r.shoot_type === t) }))} canEdit={canEdit} />;
}
