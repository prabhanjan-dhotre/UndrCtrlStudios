"use server";
// M6 Permits (PRD §10, PM-01..PM-06). Permits are a checklist, not an approval workflow — the
// client's production is responsible for permits, the studio just has to have asked and hold a
// copy. No numbering, no atomicity concern across tables, so every write here is a plain
// RLS-gated insert/update (Front Desk has permits.update but not .create, matching "the
// checklist auto-appears, staff just update it day to day").
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";

export type PermitFormState = { error?: string; ok?: boolean };

/** PM-02: auto-called right after a booking is confirmed (bookings/actions.ts setBookingStatus).
 * Idempotent — skips if this booking already has any permit rows. Defaults are a judgement call
 * (no "defaults per shoot type" setting exists yet): every shoot type gets Model release forms
 * and Usage/music licences as "to be confirmed"; Alcohol/props permit is added only when the
 * booking's own shoot-brief flagged alcohol, reusing data already collected at booking time
 * rather than guessing from shoot type alone. */
export async function ensurePermitChecklist(bookingId: number): Promise<PermitFormState> {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();

  const { count } = await supabase.from("permits").select("id", { count: "exact", head: true }).eq("booking_id", bookingId);
  if (count && count > 0) return { ok: true };

  const { data: booking } = await supabase.from("bookings").select("alcohol").eq("id", bookingId).maybeSingle();

  const types = ["Model release forms", "Usage rights / music / content licences"];
  if (booking?.alcohol) types.push("Alcohol or props permit");

  const { error } = await supabase.from("permits").insert(
    types.map((permit_type) => ({ booking_id: bookingId, permit_type, created_by: user?.id ?? null }))
  );
  if (error) return { error: error.message };
  revalidatePath(`/bookings/${bookingId}`);
  return { ok: true };
}

export async function updatePermit(permitId: number, formData: FormData): Promise<PermitFormState> {
  const needed = String(formData.get("needed") ?? "tbc");
  const responsible = String(formData.get("responsible") ?? "client");
  const status = String(formData.get("status") ?? "pending");
  const reference_no = String(formData.get("reference_no") ?? "").trim() || null;
  const valid_till = String(formData.get("valid_till") ?? "").trim() || null;
  const note = String(formData.get("note") ?? "").trim() || null;

  const supabase = await supabaseServer();
  const { data: permit } = await supabase.from("permits").select("booking_id").eq("id", permitId).maybeSingle();
  const { error } = await supabase.from("permits").update({ needed, responsible, status, reference_no, valid_till, note }).eq("id", permitId);
  if (error) return { error: error.message };
  if (permit?.booking_id) revalidatePath(`/bookings/${permit.booking_id}`);
  return { ok: true };
}

/** PM-03: called after the browser has already uploaded straight to the private 'permits'
 * Storage bucket (RLS-gated the same as this table) — this just records the path. */
export async function attachPermitDocument(permitId: number, path: string): Promise<PermitFormState> {
  const supabase = await supabaseServer();
  const { data: permit } = await supabase.from("permits").select("booking_id").eq("id", permitId).maybeSingle();
  const { error } = await supabase.from("permits").update({ document_path: path }).eq("id", permitId);
  if (error) return { error: error.message };
  if (permit?.booking_id) revalidatePath(`/bookings/${permit.booking_id}`);
  return { ok: true };
}

export async function addPermitLine(bookingId: number, permitType: string): Promise<PermitFormState> {
  if (!permitType.trim()) return { error: "Pick a permit type" };
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from("permits").insert({ booking_id: bookingId, permit_type: permitType.trim(), created_by: user?.id ?? null });
  if (error) return { error: error.message };
  revalidatePath(`/bookings/${bookingId}`);
  return { ok: true };
}
