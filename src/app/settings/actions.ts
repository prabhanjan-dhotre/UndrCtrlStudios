"use server";
// M1 Settings — Configuration + Sets and facilities (ST-01..ST-04). RLS already restricts
// `settings`/`sets` writes to Super Admin at the database level (settings_admin_write,
// sets_admin_write) — these actions rely on that, and every settings write is additionally
// logged with old/new values by the `settings_audit_trigger` (ST-04), not by app code.
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import type { Json } from "@/lib/database.types";
import { rupees } from "@/lib/money";

type ActionResult = { error?: string; ok?: boolean };

async function mergeSetting(key: string, patch: Record<string, unknown>): Promise<ActionResult> {
  const supabase = await supabaseServer();
  const { data: row } = await supabase.from("settings").select("value").eq("key", key).maybeSingle();
  const current = (row?.value as Record<string, unknown>) ?? {};
  const { error } = await supabase
    .from("settings")
    .update({ value: { ...current, ...patch } as Json })
    .eq("key", key);
  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { ok: true };
}

export async function saveStudioIdentity(formData: FormData): Promise<ActionResult> {
  const fields = ["legal_name", "gstin", "pan", "address", "state_code", "bank_account", "ifsc", "signatory"];
  const patch: Record<string, unknown> = {};
  for (const f of fields) patch[f] = String(formData.get(f) ?? "").trim();
  const placeholders = fields
    .filter((f) => f !== "state_code")
    .some((f) => !patch[f] || String(patch[f]).startsWith("["));
  patch.placeholders = placeholders;
  return mergeSetting("studio_identity", patch);
}

export async function saveEmailConfig(formData: FormData): Promise<ActionResult> {
  const patch = {
    provider: String(formData.get("provider") ?? "").trim() || null,
    from_address: String(formData.get("from_address") ?? "").trim() || null,
    oauth_id: String(formData.get("oauth_id") ?? "").trim() || null,
    digest_time_ist: String(formData.get("digest_time_ist") ?? "07:30"),
    client_facing_emails: String(formData.get("client_facing_emails") ?? "").trim() || null,
  };
  return mergeSetting("email", patch);
}

export async function setDiscountDefault(show: boolean): Promise<ActionResult> {
  return mergeSetting("documents", { show_discount_on_pdf_default: show });
}

export async function recordExportTaken(): Promise<ActionResult> {
  return mergeSetting("backup", { last_export_at: new Date().toISOString() });
}

export async function saveSeriesStart(doc_type: string, fy: string, next_number: number): Promise<ActionResult> {
  const supabase = await supabaseServer();
  if (!Number.isInteger(next_number) || next_number < 1) return { error: "Enter a whole number, 1 or more" };
  const { error } = await supabase
    .from("document_series")
    .update({ next_number })
    .eq("doc_type", doc_type)
    .eq("fy", fy);
  // The database trigger (document_series_guard_trigger) refuses this once first_issued=true,
  // except for the +1 step the numbering function itself takes.
  if (error) return { error: error.message.includes("frozen") ? "This series has already issued a document — its start number is frozen." : error.message };
  revalidatePath("/settings");
  return { ok: true };
}

export async function createSet(name: string): Promise<ActionResult> {
  const supabase = await supabaseServer();
  const trimmed = name.trim();
  if (!trimmed) return { error: "Name required" };
  const { error } = await supabase.from("sets").insert({ name: trimmed, sort_order: 999 });
  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { ok: true };
}

export async function renameSet(id: number, name: string): Promise<ActionResult> {
  const supabase = await supabaseServer();
  const trimmed = name.trim();
  if (!trimmed) return { error: "Name required" };
  const { error } = await supabase.from("sets").update({ name: trimmed }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { ok: true };
}

export async function setSetActive(id: number, active: boolean): Promise<ActionResult> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("sets").update({ active }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { ok: true };
}

// ---------------------------------------------------------------- Rate Card (ST-01, ST-02)
// Only the single most-recent version (by effective_from) is editable in place; a rate change
// otherwise creates a NEW version so the old one's history — and any booking already quoted
// against it — stays exactly as it was (ST-02's snapshot guarantee starts at the booking
// wizard in M2; this keeps versions themselves immutable once superseded).

async function isLatestRateCard(rateCardId: number): Promise<boolean> {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("rate_cards").select("id").order("effective_from", { ascending: false }).limit(1).maybeSingle();
  return data?.id === rateCardId;
}

export async function updateRateCardOvertime(rateCardId: number, stillsRupees: number, videoRupees: number): Promise<ActionResult> {
  if (!(await isLatestRateCard(rateCardId))) return { error: "Only the current version can be edited — create a new version instead." };
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: before } = await supabase.from("rate_cards").select("overtime_rate_stills_paise, overtime_rate_video_paise").eq("id", rateCardId).maybeSingle();
  const { error } = await supabase.from("rate_cards").update({
    overtime_rate_stills_paise: rupees(stillsRupees), overtime_rate_video_paise: rupees(videoRupees),
  }).eq("id", rateCardId);
  if (error) return { error: error.message };
  await supabase.from("audit_log").insert({
    user_id: user?.id ?? null, action: "rate_card.update_overtime", entity: "rate_cards", entity_id: String(rateCardId),
    old_value: before, new_value: { overtime_rate_stills_paise: rupees(stillsRupees), overtime_rate_video_paise: rupees(videoRupees) },
  });
  revalidatePath("/settings");
  return { ok: true };
}

export async function updateRateCardTier(tierId: number, rateCardId: number, stillsRupees: number, videoRupees: number): Promise<ActionResult> {
  if (!(await isLatestRateCard(rateCardId))) return { error: "Only the current version can be edited — create a new version instead." };
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: before } = await supabase.from("rate_card_tiers").select("rate_stills_paise, rate_video_paise").eq("id", tierId).maybeSingle();
  const { error } = await supabase.from("rate_card_tiers").update({
    rate_stills_paise: rupees(stillsRupees), rate_video_paise: rupees(videoRupees),
  }).eq("id", tierId);
  if (error) return { error: error.message };
  await supabase.from("audit_log").insert({
    user_id: user?.id ?? null, action: "rate_card.update_tier", entity: "rate_card_tiers", entity_id: String(tierId),
    old_value: before, new_value: { rate_stills_paise: rupees(stillsRupees), rate_video_paise: rupees(videoRupees) },
  });
  revalidatePath("/settings");
  return { ok: true };
}

export type TierInput = { hours: number; stillsRupees: number; videoRupees: number };

export async function createRateCardVersion(
  effectiveFrom: string, overtimeStillsRupees: number, overtimeVideoRupees: number,
  tiers: TierInput[], notes: string[]
): Promise<ActionResult> {
  if (!effectiveFrom) return { error: "Pick an effective date" };
  if (tiers.length === 0) return { error: "Add at least one tier" };
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: card, error } = await supabase.from("rate_cards").insert({
    title: "Rate Card", effective_from: effectiveFrom,
    overtime_rate_stills_paise: rupees(overtimeStillsRupees), overtime_rate_video_paise: rupees(overtimeVideoRupees),
    notes: notes.filter(Boolean) as unknown as Json, created_by: user?.id ?? null,
  }).select("id").single();
  if (error || !card) return { error: error?.message ?? "Could not create the new version" };
  const { error: tierErr } = await supabase.from("rate_card_tiers").insert(
    tiers.map((t, i) => ({
      rate_card_id: card.id, hours: t.hours, rate_stills_paise: rupees(t.stillsRupees),
      rate_video_paise: rupees(t.videoRupees), sort_order: i,
    }))
  );
  if (tierErr) return { error: tierErr.message };
  await supabase.from("audit_log").insert({
    user_id: user?.id ?? null, action: "rate_card.create_version", entity: "rate_cards", entity_id: String(card.id),
    new_value: { effective_from: effectiveFrom, tiers },
  });
  revalidatePath("/settings");
  return { ok: true };
}

// ---------------------------------------------------------------- Add-on catalogue (D8, ST-01)
// Per D8, rates seed at 0/"at actuals" — founders fill in real figures here when ready.
// Every insert/update is logged automatically by add_ons_audit_trigger (ST-04).

export async function createAddOn(name: string, unit: string, rateRupees: number, atActuals: boolean): Promise<ActionResult> {
  const supabase = await supabaseServer();
  if (!name.trim()) return { error: "Name required" };
  const { error } = await supabase.from("add_ons").insert({
    name: name.trim(), unit, rate_paise: atActuals ? 0 : rupees(rateRupees), at_actuals: atActuals, sort_order: 999,
  });
  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { ok: true };
}

export async function updateAddOn(id: number, name: string, unit: string, rateRupees: number, atActuals: boolean): Promise<ActionResult> {
  const supabase = await supabaseServer();
  if (!name.trim()) return { error: "Name required" };
  const { error } = await supabase.from("add_ons").update({
    name: name.trim(), unit, rate_paise: atActuals ? 0 : rupees(rateRupees), at_actuals: atActuals,
  }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { ok: true };
}

export async function setAddOnActive(id: number, active: boolean): Promise<ActionResult> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("add_ons").update({ active }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { ok: true };
}

// ---------------------------------------------------------------- Discount templates (D9, ST-01)
// Seeds empty per D9 ("templates left blank") — founders add their own. A discount applies to
// the package charge only and shows as its own invoice line; that enforcement belongs to the
// booking wizard (M2), not here — this screen only manages the reusable templates themselves.

export async function createDiscountTemplate(name: string, percent: number, threshold: string): Promise<ActionResult> {
  const supabase = await supabaseServer();
  if (!name.trim()) return { error: "Name required" };
  if (!(percent > 0 && percent <= 100)) return { error: "Percent must be between 0 and 100" };
  if (!threshold.trim()) return { error: "Describe the threshold (e.g. \"3+ completed bookings\")" };
  const { error } = await supabase.from("discount_templates").insert({
    name: name.trim(), percent, threshold: threshold.trim(), sort_order: 999,
  });
  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { ok: true };
}

export async function updateDiscountTemplate(id: number, name: string, percent: number, threshold: string): Promise<ActionResult> {
  const supabase = await supabaseServer();
  if (!name.trim()) return { error: "Name required" };
  if (!(percent > 0 && percent <= 100)) return { error: "Percent must be between 0 and 100" };
  if (!threshold.trim()) return { error: "Describe the threshold" };
  const { error } = await supabase.from("discount_templates").update({
    name: name.trim(), percent, threshold: threshold.trim(),
  }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { ok: true };
}

export async function setDiscountTemplateActive(id: number, active: boolean): Promise<ActionResult> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("discount_templates").update({ active }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { ok: true };
}
