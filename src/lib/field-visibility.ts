// D22 field-visibility switches (PAN, amounts, approve buttons, module visibility): module CRUD
// is RLS-enforced; this resolves the per-field overlay for the signed-in user's own profiles.
// A user with multiple profiles gets the most permissive result. No row for any of their
// profiles (true for Super Admin, which has no profile_field_visibility rows) defaults to
// "visible" — the sensitive-field list is a restriction for named profiles, not a default deny.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

export type Visibility = "hidden" | "masked" | "visible";
const RANK: Record<Visibility, number> = { hidden: 0, masked: 1, visible: 2 };

export async function myFieldVisibility(
  supabase: SupabaseClient<Database>,
  userId: string,
  fieldKey: string
): Promise<Visibility> {
  const { data: myProfiles } = await supabase.from("user_profiles").select("profile_id").eq("user_id", userId);
  const myIds = new Set((myProfiles ?? []).map((p) => p.profile_id));
  if (myIds.size === 0) return "visible";

  const { data: rows } = await supabase
    .from("profile_field_visibility")
    .select("profile_id, visibility")
    .eq("field_key", fieldKey);
  const mine = (rows ?? []).filter((r) => myIds.has(r.profile_id));
  if (mine.length === 0) return "visible";

  return mine.reduce<Visibility>((best, r) => {
    const v = r.visibility as Visibility;
    return RANK[v] > RANK[best] ? v : best;
  }, "hidden");
}
