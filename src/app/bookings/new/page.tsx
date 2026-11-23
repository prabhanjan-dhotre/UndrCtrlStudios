// New booking — M2 full wizard: client, slot, shoot brief, pricing, review (PRD §6 "one page,
// five sections"). Pricing uses the LIVE Rate Card/add-ons/discount templates; the server
// action recomputes amounts independently of whatever the form sends.
import { supabaseServer } from "@/lib/supabase/server";
import { NewBookingClient } from "./new-booking-client";

export default async function NewBookingPage() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: myProfiles } = await supabase.from("user_profiles").select("profiles(name)").eq("user_id", user.id);
  const canConfirm = (myProfiles ?? []).some((r) => {
    const n = (r.profiles as { name: string } | null)?.name;
    return n === "Super Admin" || n === "Studio Manager";
  });

  const { data: clients } = await supabase.from("clients").select("id, company_name, contact_name, gstin").eq("active", true).order("company_name");
  const { data: sets } = await supabase.from("sets").select("id, name").eq("active", true).eq("bookable", true).order("sort_order");
  const { data: settingsRows } = await supabase.from("settings").select("key, value").in("key", ["booking_rules", "tax", "documents"]);
  const settings: Record<string, Record<string, unknown>> = {};
  for (const row of settingsRows ?? []) settings[row.key] = row.value as Record<string, unknown>;
  const rules = settings.booking_rules ?? {};
  const tax = settings.tax ?? {};
  const documents = settings.documents ?? {};

  const { data: rateCard } = await supabase.from("rate_cards").select("id, overtime_rate_stills_paise, overtime_rate_video_paise")
    .order("effective_from", { ascending: false }).limit(1).maybeSingle();
  const { data: tiers } = rateCard
    ? await supabase.from("rate_card_tiers").select("hours, rate_stills_paise, rate_video_paise").eq("rate_card_id", rateCard.id).order("sort_order")
    : { data: [] };
  const { data: addOns } = await supabase.from("add_ons").select("id, name, unit, rate_paise, at_actuals").eq("active", true).order("sort_order");
  const { data: discountTemplates } = await supabase.from("discount_templates").select("id, name, percent, threshold").eq("active", true).order("sort_order");

  return (
    <NewBookingClient
      clients={(clients ?? []).map((c) => ({ id: c.id, label: c.company_name ?? c.contact_name, gstin: c.gstin }))}
      sets={sets ?? []}
      canConfirm={canConfirm}
      defaultCallMinutes={Number(rules.call_minutes_default ?? 60)}
      minimumSlotMinutes={Number(rules.minimum_slot_minutes ?? 120)}
      tiers={tiers ?? []}
      addOns={addOns ?? []}
      discountTemplates={discountTemplates ?? []}
      taxRule={String(tax.split_rule ?? "by_client_state") as "by_client_state" | "always_studio_state"}
      studioState={String(tax.studio_state_code ?? "27")}
      gstPercent={Number(tax.gst_percent ?? 18)}
      showDiscountDefault={Boolean(documents.show_discount_on_pdf_default)}
    />
  );
}
