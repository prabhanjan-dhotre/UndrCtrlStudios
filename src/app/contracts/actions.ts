"use server";
// M6 Contracts (PRD §9, CT-01..CT-08). Numbering (CT-2026-0001) is the only part that needs the
// locked-counter treatment (create_contract_draft RPC); every status transition after that is a
// plain RLS-gated update — Studio Manager/Super Admin hold contracts.update, Front Desk doesn't,
// which already matches CT-04's "Studio Manager or above" approval language, so the TS layer
// only needs to add the extra manager-gate for Sent/Waived/Void on top of that floor.
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { renderMergeFields } from "@/lib/contract";
import { formatINR } from "@/lib/money";
import { SHOOT_TYPE_LABEL, fmtDateIST, fmtTimeIST } from "@/lib/booking-ui";
import type { Json } from "@/lib/database.types";

export type ContractFormState = { error?: string; ok?: boolean; contractId?: number };

async function isManagerOrAbove(): Promise<boolean> {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data: myProfiles } = await supabase.from("user_profiles").select("profiles(name)").eq("user_id", user.id);
  return (myProfiles ?? []).some((r) => {
    const n = (r.profiles as { name: string } | null)?.name;
    return n === "Super Admin" || n === "Studio Manager";
  });
}

/** CT-03: auto-called right after a booking is confirmed (bookings/actions.ts setBookingStatus).
 * Idempotent — create_contract_draft returns the existing non-void contract's id if there is
 * one, so calling this again is always safe. */
export async function ensureContractDraft(bookingId: number): Promise<ContractFormState> {
  const supabase = await supabaseServer();
  const { data: booking } = await supabase
    .from("bookings")
    .select("booking_no, shoot_type, starts_at, ends_at, call_minutes, pricing_snapshot, clients(contact_name, company_name)")
    .eq("id", bookingId).maybeSingle();
  if (!booking) return { error: "Booking not found" };

  const { data: template } = await supabase
    .from("contract_templates").select("id, body")
    .eq("shoot_type", booking.shoot_type).eq("is_current", true).maybeSingle();
  if (!template) return { error: `No current contract template for shoot type "${booking.shoot_type}"` };

  const { data: identityRow } = await supabase.from("settings").select("value").eq("key", "studio_identity").maybeSingle();
  const identity = (identityRow?.value as Record<string, string>) ?? {};

  const snapshot = booking.pricing_snapshot as Record<string, number> | null;
  const client = booking.clients as { contact_name: string; company_name: string | null } | null;

  const mergeData: Record<string, string> = {
    studio_legal_name: identity.legal_name ?? "[STUDIO LEGAL NAME]",
    client_name: client?.contact_name ?? "—",
    company_name: client?.company_name ?? client?.contact_name ?? "—",
    booking_no: booking.booking_no,
    shoot_date: fmtDateIST(booking.starts_at),
    shoot_time: `${fmtTimeIST(booking.starts_at)}–${fmtTimeIST(booking.ends_at)}`,
    shoot_type_label: SHOOT_TYPE_LABEL[booking.shoot_type] ?? booking.shoot_type,
    package_rate: snapshot ? formatINR(snapshot.package_charge_paise) : "[to be finalized]",
    advance_amount: snapshot ? formatINR(snapshot.advance_paise) : "[to be finalized]",
    overtime_rate: snapshot?.overtime_rate_stills_paise ? formatINR(snapshot.overtime_rate_stills_paise) + "/hour" : "[per Rate Card]",
  };
  const frozenBody = renderMergeFields(template.body, mergeData);

  const { data: id, error } = await supabase.rpc("create_contract_draft", {
    p_booking_id: bookingId, p_template_id: template.id, p_frozen_body: frozenBody, p_merge_data: mergeData as unknown as Json,
  });
  if (error) return { error: error.message };
  revalidatePath(`/bookings/${bookingId}`);
  revalidatePath("/contracts");
  return { ok: true, contractId: id ?? undefined };
}

export async function updateDraftBody(contractId: number, body: string): Promise<ContractFormState> {
  if (!body.trim()) return { error: "The contract text can't be empty" };
  const supabase = await supabaseServer();
  const { data: contract } = await supabase.from("contracts").select("status, booking_id").eq("id", contractId).maybeSingle();
  if (contract?.status !== "draft") return { error: "Only a draft can be edited" };
  const { error } = await supabase.from("contracts").update({ frozen_body: body }).eq("id", contractId);
  if (error) return { error: error.message };
  revalidatePath(`/contracts/${contractId}`);
  if (contract.booking_id) revalidatePath(`/bookings/${contract.booking_id}`);
  return { ok: true };
}

/** CT-04: "Studio Manager or above" approval to send. No email provider exists in this app (same
 * gap as every other "send" in this build) — this just records that it was handed to the client. */
export async function markContractSent(contractId: number): Promise<ContractFormState> {
  if (!(await isManagerOrAbove())) return { error: "Only a Studio Manager or Super Admin can mark a contract sent" };
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: contract } = await supabase.from("contracts").select("status, booking_id").eq("id", contractId).maybeSingle();
  if (contract?.status !== "draft") return { error: "Only a draft can be sent" };
  const { error } = await supabase.from("contracts").update({ status: "sent", sent_at: new Date().toISOString(), sent_by: user?.id ?? null }).eq("id", contractId);
  if (error) return { error: error.message };
  revalidatePath(`/contracts/${contractId}`);
  if (contract.booking_id) revalidatePath(`/bookings/${contract.booking_id}`);
  return { ok: true };
}

/** CT-05: called after the browser has already uploaded the scan straight to the private
 * 'contracts' Storage bucket (RLS-gated the same as this table) — this just records the result. */
export async function markSigned(contractId: number, signedByName: string, scanPath: string): Promise<ContractFormState> {
  if (!signedByName.trim()) return { error: "Enter who signed it" };
  const supabase = await supabaseServer();
  const { data: contract } = await supabase.from("contracts").select("status, booking_id").eq("id", contractId).maybeSingle();
  if (contract?.status !== "draft" && contract?.status !== "sent") return { error: "Only a draft or sent contract can be marked signed" };
  const { error } = await supabase.from("contracts").update({
    status: "signed", signed_at: new Date().toISOString(), signed_by_name: signedByName.trim(), signed_scan_path: scanPath,
  }).eq("id", contractId);
  if (error) return { error: error.message };
  revalidatePath(`/contracts/${contractId}`);
  if (contract.booking_id) revalidatePath(`/bookings/${contract.booking_id}`);
  return { ok: true };
}

export async function waiveContract(contractId: number, reason: string): Promise<ContractFormState> {
  if (!(await isManagerOrAbove())) return { error: "Only a Studio Manager or Super Admin can waive a contract" };
  if (!reason.trim()) return { error: "A reason is required" };
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: contract } = await supabase.from("contracts").select("status, booking_id").eq("id", contractId).maybeSingle();
  if (contract?.status === "signed" || contract?.status === "void") return { error: `A ${contract.status} contract can't be waived` };
  const { error } = await supabase.from("contracts").update({ status: "waived", waived_reason: reason.trim(), waived_by: user?.id ?? null }).eq("id", contractId);
  if (error) return { error: error.message };
  revalidatePath(`/contracts/${contractId}`);
  if (contract?.booking_id) revalidatePath(`/bookings/${contract.booking_id}`);
  return { ok: true };
}

export async function voidContract(contractId: number, reason: string): Promise<ContractFormState> {
  if (!(await isManagerOrAbove())) return { error: "Only a Studio Manager or Super Admin can void a contract" };
  if (!reason.trim()) return { error: "A reason is required" };
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: contract } = await supabase.from("contracts").select("status, booking_id").eq("id", contractId).maybeSingle();
  if (contract?.status === "void") return { error: "Already void" };
  const { error } = await supabase.from("contracts").update({ status: "void", void_reason: reason.trim(), voided_by: user?.id ?? null }).eq("id", contractId);
  if (error) return { error: error.message };
  revalidatePath(`/contracts/${contractId}`);
  if (contract?.booking_id) revalidatePath(`/bookings/${contract.booking_id}`);
  return { ok: true };
}

export type TemplateFormState = { error?: string; ok?: boolean };

/** CT-01: editing never updates a row — it inserts the next version for that shoot type and
 * flips is_current, so CT-06 (a contract keeps its own frozen_body) is never the only thing
 * standing between an edit and a signed agreement quietly changing meaning. */
export async function saveTemplateVersion(shootType: string, title: string, body: string): Promise<TemplateFormState> {
  if (!(await isManagerOrAbove())) return { error: "Only a Studio Manager or Super Admin can edit contract templates" };
  if (!title.trim() || !body.trim()) return { error: "Title and body are required" };
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: current } = await supabase.from("contract_templates").select("version").eq("shoot_type", shootType).eq("is_current", true).maybeSingle();
  const nextVersion = (current?.version ?? 0) + 1;

  // Clear the old current version first so the new insert never collides with
  // contract_templates_current_idx (at most one is_current row per shoot type).
  await supabase.from("contract_templates").update({ is_current: false }).eq("shoot_type", shootType).eq("is_current", true);
  const { error: insertError } = await supabase.from("contract_templates").insert({
    shoot_type: shootType, version: nextVersion, title: title.trim(), body, is_current: true, created_by: user?.id ?? null,
  });
  if (insertError) return { error: insertError.message };

  revalidatePath("/contracts/templates");
  return { ok: true };
}
