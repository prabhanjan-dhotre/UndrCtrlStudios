"use server";
// M2 Booking core — thin wrappers around the SECURITY DEFINER RPCs in
// supabase/migrations/20261118000006_booking_core.sql + 20261119000001_booking_brief_and_fixes.sql.
// Availability/role enforcement lives in the database; pricing is computed here (reusing the
// same golden-tested src/lib/pricing.ts) and saved as a snapshot (ST-02) — the client only ever
// sends SELECTIONS (tier, add-on quantities, discount), never amounts; this recomputes from the
// live Rate Card/add-on/discount data so nothing sent by the browser is trusted for money.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { computeBookingPricing, type AddOnCatalogueItem, type DiscountTemplate } from "@/lib/booking-pricing";
import type { SplitRule } from "@/lib/gst";
import type { Json } from "@/lib/database.types";
import { ensureAdvanceInvoiceDraft, ensureFinalInvoiceDraft, updateFinalInvoiceDraft } from "@/app/invoices/actions";
import { ensureContractDraft } from "@/app/contracts/actions";
import { ensurePermitChecklist } from "@/app/permits/actions";

export type BookingFormState = { error?: string; ok?: boolean; bookingId?: number; bookingNo?: string };

export async function createBooking(_prev: BookingFormState, formData: FormData): Promise<BookingFormState> {
  const supabase = await supabaseServer();
  const setIds = formData.getAll("set_ids").map(Number).filter((n) => Number.isFinite(n));
  const clientId = Number(formData.get("client_id"));
  const date = String(formData.get("date") ?? "");
  const startTime = String(formData.get("start_time") ?? "");
  const endTime = String(formData.get("end_time") ?? "");
  const callMinutes = Number(formData.get("call_minutes") ?? 0);
  const shootType = String(formData.get("shoot_type") ?? "");
  const status = String(formData.get("status") ?? "enquiry");
  const notes = String(formData.get("notes") ?? "").trim() || null;
  const blockRemainingSets = formData.get("block_remaining_sets") === "on";

  // Shoot brief (PRD §6 §3)
  const greenRoom = formData.get("green_room") === "on";
  const equipmentNotes = String(formData.get("equipment_notes") ?? "").trim() || null;
  const electricityNeeded = formData.get("electricity_needed") === "on";
  const electricityNotes = String(formData.get("electricity_notes") ?? "").trim() || null;
  const crewSize = formData.get("crew_size") ? Number(formData.get("crew_size")) : null;
  const peopleOnSet = formData.get("people_on_set") ? Number(formData.get("people_on_set")) : null;
  const foodOnSet = formData.get("food_on_set") === "on";
  const smokeHaze = formData.get("smoke_haze") === "on";
  const liveAnimals = formData.get("live_animals") === "on";
  const alcohol = formData.get("alcohol") === "on";

  // Pricing selections (§4) — only selections, amounts are recomputed server-side below.
  const tierHours = formData.get("tier_hours") ? Number(formData.get("tier_hours")) : null;
  const customPackageRupees = formData.get("custom_package_rupees") ? Number(formData.get("custom_package_rupees")) : null;
  const addOnIds = formData.getAll("addon_id").map(Number);
  const addOnQtys = formData.getAll("addon_qty").map(Number);
  const selectedAddOns = addOnIds.map((id, i) => ({ addOnId: id, quantity: addOnQtys[i] || 1 })).filter((s) => s.quantity > 0);
  const discountTemplateId = formData.get("discount_template_id") ? Number(formData.get("discount_template_id")) : null;
  const manualDiscountPercent = formData.get("manual_discount_percent") ? Number(formData.get("manual_discount_percent")) : null;
  const manualDiscountReason = String(formData.get("manual_discount_reason") ?? "").trim() || null;
  const showDiscountOverride = formData.get("show_discount_on_pdf"); // "on" | "off" | null (null = use Configuration default)

  if (!clientId) return { error: "Pick a client" };
  if (setIds.length === 0) return { error: "Pick at least one set" };
  if (!date || !startTime || !endTime) return { error: "Pick a date, start and end time" };
  if (!tierHours && !customPackageRupees) return { error: "Pick a package or enter a custom charge" };
  if (manualDiscountPercent && manualDiscountPercent > 0 && !manualDiscountReason) {
    return { error: "A manual discount needs a typed reason" };
  }

  const startsAt = new Date(`${date}T${startTime}:00+05:30`).toISOString();
  const endsAt = new Date(`${date}T${endTime}:00+05:30`).toISOString();

  const { data, error } = await supabase.rpc("create_booking", {
    p_client_id: clientId,
    p_shoot_type: shootType,
    p_starts_at: startsAt,
    p_ends_at: endsAt,
    p_call_minutes: callMinutes,
    p_set_ids: setIds,
    p_status: status,
    p_notes: notes ?? undefined,
    p_block_remaining_sets: blockRemainingSets,
    p_green_room: greenRoom,
    p_equipment_notes: equipmentNotes ?? undefined,
    p_electricity_needed: electricityNeeded,
    p_electricity_notes: electricityNotes ?? undefined,
    p_crew_size: crewSize ?? undefined,
    p_people_on_set: peopleOnSet ?? undefined,
    p_food_on_set: foodOnSet,
    p_smoke_haze: smokeHaze,
    p_live_animals: liveAnimals,
    p_alcohol: alcohol,
  });
  if (error) return { error: friendlyError(error.message) };
  const row = data?.[0];
  if (!row) return { error: "Could not create the booking" };

  await savePricingSnapshot(row.id, {
    shootType, tierHours, customPackageRupees, selectedAddOns, discountTemplateId, manualDiscountPercent, manualDiscountReason,
  });
  if (showDiscountOverride === "on" || showDiscountOverride === "off") {
    await supabase.from("bookings").update({ show_discount_on_pdf: showDiscountOverride === "on" }).eq("id", row.id);
  }

  // A booking can be created already Confirmed (Studio Manager+) — same auto-drafts as
  // confirming an existing one, and just as non-blocking if any of them fails.
  if (status === "confirmed") {
    try {
      await ensureAdvanceInvoiceDraft(row.id);
      await ensureContractDraft(row.id);
      await ensurePermitChecklist(row.id);
    } catch (e) {
      console.error("draft creation on booking creation failed", e);
    }
  }

  revalidatePath("/bookings");
  revalidatePath("/calendar");
  revalidatePath("/home");
  redirect(`/bookings/${row.id}`);
}

/** Recomputes and saves the pricing snapshot from LIVE Rate Card/add-on/discount/tax data —
 * never from amounts the client sent. Used at creation and whenever the brief changes. */
async function savePricingSnapshot(bookingId: number, sel: {
  shootType: string; tierHours: number | null; customPackageRupees: number | null;
  selectedAddOns: { addOnId: number; quantity: number }[];
  discountTemplateId: number | null; manualDiscountPercent: number | null; manualDiscountReason: string | null;
}): Promise<void> {
  const supabase = await supabaseServer();

  const [{ data: client }, { data: rateCard }, { data: addOns }, { data: taxRow }, { data: me } ] = await Promise.all([
    supabase.from("bookings").select("client_id, clients(gstin)").eq("id", bookingId).maybeSingle()
      .then((r) => ({ data: r.data ? { gstin: (r.data.clients as { gstin: string | null } | null)?.gstin ?? null } : null })),
    supabase.from("rate_cards").select("id, effective_from, overtime_rate_stills_paise, overtime_rate_video_paise")
      .order("effective_from", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("add_ons").select("id, name, unit, rate_paise, at_actuals").eq("active", true),
    supabase.from("settings").select("value").eq("key", "tax").maybeSingle(),
    supabase.auth.getUser(),
  ]);

  let tier = null;
  if (sel.tierHours && rateCard) {
    const { data: tierRow } = await supabase.from("rate_card_tiers").select("hours, rate_stills_paise, rate_video_paise")
      .eq("rate_card_id", rateCard.id).eq("hours", sel.tierHours).maybeSingle();
    tier = tierRow;
  }
  let discountTemplate: DiscountTemplate = null;
  if (sel.discountTemplateId) {
    const { data: dt } = await supabase.from("discount_templates").select("id, name, percent").eq("id", sel.discountTemplateId).maybeSingle();
    discountTemplate = dt;
  }

  const tax = (taxRow?.value as Record<string, unknown>) ?? {};
  const result = computeBookingPricing({
    shootType: sel.shootType,
    tier,
    customPackageRupees: sel.customPackageRupees,
    addOnCatalogue: (addOns ?? []) as AddOnCatalogueItem[],
    selectedAddOns: sel.selectedAddOns,
    discountTemplate,
    manualDiscountPercent: discountTemplate ? null : sel.manualDiscountPercent,
    manualDiscountReason: sel.manualDiscountReason,
    clientGstin: client?.gstin,
    taxRule: (tax.split_rule as SplitRule) ?? "by_client_state",
    studioState: String(tax.studio_state_code ?? "27"),
    gstPercent: Number(tax.gst_percent ?? 18),
    advancePercent: 50,
  });

  const snapshot = {
    computed_at: new Date().toISOString(),
    computed_by: me?.user?.id ?? null,
    rate_card_id: rateCard?.id ?? null,
    rate_card_effective_from: rateCard?.effective_from ?? null,
    tier_hours: result.tierHours,
    package_charge_paise: result.packageChargePaise,
    add_ons: result.addOnLines,
    addons_total_paise: result.addOnsTotalPaise,
    discount_label: result.discountLabel,
    discount_paise: result.discountPaise,
    overtime_paise: result.breakdown.overtime,
    taxable_paise: result.breakdown.taxable,
    gst: result.breakdown.gst,
    total_paise: result.breakdown.total,
    round_off_paise: result.breakdown.roundOff,
    advance_percent: 50,
    advance_paise: result.breakdown.advance.total,
    overtime_rate_stills_paise: rateCard?.overtime_rate_stills_paise ?? null,
    overtime_rate_video_paise: rateCard?.overtime_rate_video_paise ?? null,
  };

  await supabase.from("bookings").update({ pricing_snapshot: snapshot as unknown as Json }).eq("id", bookingId);
}

export async function updateBookingSets(
  bookingId: number, date: string, startTime: string, endTime: string, callMinutes: number, setIds: number[]
): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await supabaseServer();
  const startsAt = new Date(`${date}T${startTime}:00+05:30`).toISOString();
  const endsAt = new Date(`${date}T${endTime}:00+05:30`).toISOString();
  const { error } = await supabase.rpc("update_booking_sets", {
    p_booking_id: bookingId, p_starts_at: startsAt, p_ends_at: endsAt, p_call_minutes: callMinutes, p_set_ids: setIds,
  });
  if (error) return { error: friendlyError(error.message) };
  revalidatePath("/bookings");
  revalidatePath(`/bookings/${bookingId}`);
  revalidatePath("/calendar");
  return { ok: true };
}

export async function setBookingStatus(
  bookingId: number, status: string, cancelledReason?: string
): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("set_booking_status", {
    p_booking_id: bookingId, p_status: status, p_cancelled_reason: cancelledReason ?? undefined,
  });
  if (error) return { error: friendlyError(error.message) };

  // BL-04/BL-06: draft invoices auto-created on the matching transition. Never let a drafting
  // failure undo a status change that already succeeded — log and move on.
  try {
    if (status === "confirmed") {
      await ensureAdvanceInvoiceDraft(bookingId);
      await ensureContractDraft(bookingId);
      await ensurePermitChecklist(bookingId);
    } else if (status === "shoot_completed") {
      await ensureFinalInvoiceDraft(bookingId);
    }
  } catch (e) {
    console.error("draft creation on status change failed", e);
  }

  revalidatePath("/bookings");
  revalidatePath(`/bookings/${bookingId}`);
  revalidatePath("/calendar");
  revalidatePath("/home");
  return { ok: true };
}

/** TM-01/TM-02 manual override of the automatic start (private.auto_start_shoots, every minute
 * via pg_cron) — for starting early, or re-starting a shoot the automatic job missed. */
export async function startShoot(bookingId: number): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("record_timer_start", { p_booking_id: bookingId });
  if (error) return { error: friendlyError(error.message) };
  revalidatePath(`/bookings/${bookingId}`);
  revalidatePath("/bookings");
  revalidatePath("/home");
  return { ok: true };
}

/** TM-03/TM-06: stops the timer (overtime is then computed from the now-populated
 * timer_ended_at by ensureFinalInvoiceDraft, same golden-tested overtimeCharge() every other
 * overtime figure uses), then folds any extra items the End Shoot prompt collected into the
 * freshly-drafted final invoice via the existing, reasoned updateFinalInvoiceDraft edit path. */
export async function endShoot(bookingId: number, extraItemsPaise: number, extraItemsNote: string): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("record_timer_stop", { p_booking_id: bookingId });
  if (error) return { error: friendlyError(error.message) };

  try {
    const draft = await ensureFinalInvoiceDraft(bookingId);
    if (draft.ok && draft.documentId && extraItemsPaise > 0) {
      const { data: doc } = await supabase.from("documents").select("lines").eq("id", draft.documentId).maybeSingle();
      const currentAddons = Number((doc?.lines as Record<string, number> | null)?.addons_total_paise ?? 0);
      await updateFinalInvoiceDraft(
        draft.documentId,
        { addonsTotalPaise: currentAddons + extraItemsPaise },
        extraItemsNote.trim() || "Extra items recorded at End Shoot"
      );
    }
  } catch (e) {
    console.error("final invoice draft/extras after End Shoot failed", e);
  }

  revalidatePath(`/bookings/${bookingId}`);
  revalidatePath("/bookings");
  revalidatePath("/invoices");
  revalidatePath("/home");
  return { ok: true };
}

/** Studio Manager/Super Admin only (PRD §6). Does not touch an already-issued invoice — BL-03
 * keeps issued documents immutable, so a correction after issuance needs a credit note instead. */
export async function correctShootTime(
  bookingId: number, field: "start" | "end", newTime: string, reason: string
): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("correct_shoot_time", {
    p_booking_id: bookingId, p_field: field, p_new_time: newTime, p_reason: reason,
  });
  if (error) return { error: friendlyError(error.message) };
  revalidatePath(`/bookings/${bookingId}`);
  return { ok: true };
}

function friendlyError(message: string): string {
  if (message.includes("exclusion constraint") || message.includes("conflicting key")) {
    return "That slot just got taken on one of the sets you picked — pick another time.";
  }
  if (message.includes("not authorized")) return "Your role can't do that.";
  return message;
}
