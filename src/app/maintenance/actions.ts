"use server";
// M7 Maintenance (PRD §12, MT-01..MT-07). Numbering + the optional calendar block happen in one
// atomic RPC (create_maintenance_ticket); every later transition goes through set_ticket_status,
// which also logs the who/when timeline (MT-02) and, on Close, creates the pre-filled expense
// (MT-05) in the same call so a closed ticket can never be left without one.
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { rupees } from "@/lib/money";

export type TicketFormState = { error?: string; ok?: boolean; ticketId?: number };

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

/** MT-06 pre-flight: lists bookings whose own slot overlaps the proposed block on these sets,
 * so staff see the clash BEFORE attempting it — a block that genuinely overlaps a blocking
 * booking is still refused outright by the GiST exclusion constraint when they go ahead. */
export async function checkBlockClashes(setIds: number[], startsAt: string, endsAt: string) {
  if (setIds.length === 0) return [];
  const supabase = await supabaseServer();
  // PostgREST range operator "ov" maps to Postgres's && (overlap) — the exact test the GiST
  // exclusion constraint itself uses, so a clash flagged here is a clash the constraint would
  // actually enforce.
  const { data } = await supabase
    .from("booking_sets")
    .select("period, bookings(id, booking_no, status, clients(company_name, contact_name))")
    .eq("kind", "booking")
    .in("set_id", setIds)
    .filter("period", "ov", `[${startsAt},${endsAt})`);
  return (data ?? [])
    .map((r) => ({ booking: r.bookings as unknown as { id: number; booking_no: string; status: string; clients: { company_name: string | null; contact_name: string } | null } }))
    .filter((r) => r.booking);
}

export async function reportTicket(formData: FormData): Promise<TicketFormState> {
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const assetId = formData.get("asset_id") ? Number(formData.get("asset_id")) : null;
  const priority = String(formData.get("priority") ?? "normal");
  const trigger = String(formData.get("trigger") ?? "staff_report");
  const relatedBookingId = formData.get("related_booking_id") ? Number(formData.get("related_booking_id")) : null;
  const blockSetIds = formData.getAll("block_set_ids").map(Number);
  const blockDate = String(formData.get("block_date") ?? "");
  const blockStart = String(formData.get("block_start") ?? "");
  const blockEnd = String(formData.get("block_end") ?? "");

  if (!title) return { error: "Enter a title" };
  if (priority === "blocks_studio" && (blockSetIds.length === 0 || !blockDate || !blockStart || !blockEnd)) {
    return { error: "Blocks Studio needs at least one set and a date/time range" };
  }

  const blockStartsAt = priority === "blocks_studio" ? new Date(`${blockDate}T${blockStart}:00+05:30`).toISOString() : null;
  const blockEndsAt = priority === "blocks_studio" ? new Date(`${blockDate}T${blockEnd}:00+05:30`).toISOString() : null;

  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc("create_maintenance_ticket", {
    p_title: title, p_description: description ?? undefined, p_asset_id: assetId ?? undefined,
    p_priority: priority, p_trigger: trigger, p_related_booking_id: relatedBookingId ?? undefined,
    p_block_set_ids: priority === "blocks_studio" ? blockSetIds : undefined,
    p_block_starts_at: blockStartsAt ?? undefined, p_block_ends_at: blockEndsAt ?? undefined,
  });
  if (error) {
    if (error.message.includes("exclusion constraint") || error.message.includes("conflicting key")) {
      return { error: "That block overlaps a booking that's already holding one of those sets — reschedule or cancel it first." };
    }
    return { error: error.message };
  }

  revalidatePath("/maintenance");
  if (assetId) revalidatePath(`/assets/${assetId}`);
  return { ok: true, ticketId: data ?? undefined };
}

export async function assignTicket(ticketId: number, vendorId: number, expectedDate: string): Promise<TicketFormState> {
  if (!(await isManagerOrAbove())) return { error: "Only a Studio Manager or Super Admin can assign a vendor" };
  if (!vendorId || !expectedDate) return { error: "Pick a vendor and an expected date" };
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("set_ticket_status", {
    p_ticket_id: ticketId, p_status: "assigned", p_vendor_id: vendorId, p_expected_date: expectedDate,
  });
  if (error) return { error: error.message };
  revalidatePath("/maintenance");
  revalidatePath(`/maintenance/${ticketId}`);
  return { ok: true };
}

export async function startProgress(ticketId: number, costEstimateRupees: number | null): Promise<TicketFormState> {
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("set_ticket_status", {
    p_ticket_id: ticketId, p_status: "in_progress",
    p_cost_estimate_paise: costEstimateRupees ? rupees(costEstimateRupees) : undefined,
  });
  if (error) return { error: error.message };
  revalidatePath("/maintenance");
  revalidatePath(`/maintenance/${ticketId}`);
  return { ok: true };
}

export async function resolveTicket(ticketId: number, note: string): Promise<TicketFormState> {
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("set_ticket_status", {
    p_ticket_id: ticketId, p_status: "resolved", p_note: note || undefined,
  });
  if (error) return { error: error.message };
  revalidatePath("/maintenance");
  revalidatePath(`/maintenance/${ticketId}`);
  return { ok: true };
}

/** MT-05: closing creates a pre-filled expense Accounts must still confirm — done inside
 * set_ticket_status itself, atomically with the status change. */
export async function closeTicket(ticketId: number, finalCostRupees: number, billPath: string | null): Promise<TicketFormState> {
  if (!(await isManagerOrAbove())) return { error: "Only a Studio Manager or Super Admin can close a ticket" };
  if (!finalCostRupees || finalCostRupees <= 0) return { error: "Enter the final cost" };
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("set_ticket_status", {
    p_ticket_id: ticketId, p_status: "closed", p_final_cost_paise: rupees(finalCostRupees), p_bill_path: billPath ?? undefined,
  });
  if (error) return { error: error.message };
  revalidatePath("/maintenance");
  revalidatePath(`/maintenance/${ticketId}`);
  revalidatePath("/accounts");
  return { ok: true };
}

export async function attachTicketPhoto(ticketId: number, path: string): Promise<TicketFormState> {
  const supabase = await supabaseServer();
  const { data: ticket } = await supabase.from("maintenance_tickets").select("photo_paths").eq("id", ticketId).maybeSingle();
  const paths = Array.isArray(ticket?.photo_paths) ? (ticket!.photo_paths as string[]) : [];
  const { error } = await supabase.from("maintenance_tickets").update({ photo_paths: [...paths, path] }).eq("id", ticketId);
  if (error) return { error: error.message };
  revalidatePath(`/maintenance/${ticketId}`);
  return { ok: true };
}

export type VendorFormState = { error?: string; ok?: boolean };

export async function createVendor(formData: FormData): Promise<VendorFormState> {
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Enter a vendor name" };
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from("vendors").insert({
    name, trade: String(formData.get("trade") ?? "").trim() || null,
    phone: String(formData.get("phone") ?? "").trim() || null,
    email: String(formData.get("email") ?? "").trim() || null,
    gstin: String(formData.get("gstin") ?? "").trim() || null,
    created_by: user?.id ?? null,
  });
  if (error) return { error: error.message };
  revalidatePath("/maintenance/vendors");
  return { ok: true };
}

export async function setVendorActive(id: number, active: boolean): Promise<VendorFormState> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("vendors").update({ active }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/maintenance/vendors");
  return { ok: true };
}
