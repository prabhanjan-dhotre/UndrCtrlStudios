// S20 Settings — Configuration + Sets and facilities (M1, ST-01..ST-04). Super Admin edits;
// everyone else sees the same data read-only (founders/Accounts still need to see current
// rules even when they can't change them — CLAUDE.md conventions note).
import { supabaseServer } from "@/lib/supabase/server";
import { SettingsClient } from "./settings-client";

export default async function SettingsPage() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: myProfiles } = await supabase
    .from("user_profiles")
    .select("profiles(name)")
    .eq("user_id", user.id);
  const isSuperAdmin = (myProfiles ?? []).some((r) => (r.profiles as { name: string } | null)?.name === "Super Admin");

  const { data: settingsRows } = await supabase.from("settings").select("key, value");
  const settings: Record<string, Record<string, unknown>> = {};
  for (const row of settingsRows ?? []) settings[row.key] = row.value as Record<string, unknown>;

  const { data: series } = await supabase
    .from("document_series")
    .select("doc_type, fy, prefix, next_number, first_issued")
    .order("doc_type");

  const { data: sets } = await supabase
    .from("sets")
    .select("id, name, active, sort_order")
    .order("sort_order");

  const { data: latestCard } = await supabase
    .from("rate_cards")
    .select("id, title, effective_from, overtime_rate_stills_paise, overtime_rate_video_paise, notes")
    .order("effective_from", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data: tiers } = latestCard
    ? await supabase.from("rate_card_tiers").select("id, hours, rate_stills_paise, rate_video_paise, sort_order").eq("rate_card_id", latestCard.id).order("sort_order")
    : { data: [] };
  const { count: historyCount } = await supabase.from("rate_cards").select("id", { count: "exact", head: true });

  const { data: addOns } = await supabase
    .from("add_ons")
    .select("id, name, unit, rate_paise, at_actuals, active, sort_order")
    .order("sort_order");

  const { data: discountTemplates } = await supabase
    .from("discount_templates")
    .select("id, name, percent, threshold, active, sort_order")
    .order("sort_order");

  return (
    <SettingsClient
      canEdit={isSuperAdmin}
      settings={settings}
      series={series ?? []}
      sets={sets ?? []}
      rateCard={latestCard ? { ...latestCard, notes: (latestCard.notes as unknown as string[]) ?? [] } : null}
      rateCardTiers={tiers ?? []}
      rateCardVersionCount={historyCount ?? 0}
      addOns={addOns ?? []}
      discountTemplates={discountTemplates ?? []}
    />
  );
}
