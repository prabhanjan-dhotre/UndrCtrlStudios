"use server";
// M3 Leads (PRD §8, LD-01..LD-10). Module-level RLS (leads_select/insert/update) is the real
// gate; these actions add the business rules the PRD calls out: a lost lead must carry a reason
// (also enforced by the leads_lost_needs_reason CHECK, so this is belt-and-suspenders), every
// status change and PDF-sent is timeline-logged (LD-04), and converting (LD-06) reuses the SAME
// create_booking RPC every other booking goes through — that keeps the one availability-sensitive
// step atomic. The bookkeeping after it (client lookup/creation, marking the lead Converted) is
// not atomic with it; a failure there leaves a valid booking+client not yet linked, which is
// recoverable, unlike a partial availability write would be.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";

export type LeadFormState = { error?: string; ok?: boolean; leadId?: number };

function readLeadForm(formData: FormData) {
  return {
    name: String(formData.get("name") ?? "").trim(),
    company: String(formData.get("company") ?? "").trim() || null,
    phone: String(formData.get("phone") ?? "").trim() || null,
    email: String(formData.get("email") ?? "").trim() || null,
    source: String(formData.get("source") ?? "").trim(),
    referrer_name: String(formData.get("referrer_name") ?? "").trim() || null,
    instagram_handle: String(formData.get("instagram_handle") ?? "").trim() || null,
    shoot_type_interest: String(formData.get("shoot_type_interest") ?? "").trim() || null,
    rough_dates: String(formData.get("rough_dates") ?? "").trim() || null,
    lead_notes: String(formData.get("lead_notes") ?? "").trim() || null,
    assigned_to: String(formData.get("assigned_to") ?? "").trim() || null,
    next_follow_up_at: String(formData.get("next_follow_up_at") ?? "").trim() || null,
    follow_up_note: String(formData.get("follow_up_note") ?? "").trim() || null,
  };
}

function validate(f: ReturnType<typeof readLeadForm>): string | null {
  if (!f.name) return "Name is required";
  if (!f.source) return "Pick a source";
  if (!f.phone && !f.email) return "Enter a phone number or email so staff can follow up";
  return null;
}

/** LD-05: non-blocking — tells the caller if an active lead already has this phone or email. */
export async function checkDuplicateLead(phone: string | null, email: string | null): Promise<{ id: number; name: string }[]> {
  if (!phone && !email) return [];
  const supabase = await supabaseServer();
  const orParts: string[] = [];
  if (phone) orParts.push(`phone.eq.${phone}`);
  if (email) orParts.push(`email.eq.${email}`);
  const { data } = await supabase.from("leads").select("id, name").eq("active", true).or(orParts.join(",")).limit(5);
  return data ?? [];
}

export async function createLead(_prev: LeadFormState, formData: FormData): Promise<LeadFormState> {
  const f = readLeadForm(formData);
  const err = validate(f);
  if (err) return { error: err };

  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const nextFollowUp = f.next_follow_up_at ? new Date(`${f.next_follow_up_at}T09:00:00+05:30`).toISOString() : null;

  const { data, error } = await supabase.from("leads").insert({
    name: f.name, company: f.company, phone: f.phone, email: f.email, source: f.source,
    referrer_name: f.referrer_name, instagram_handle: f.instagram_handle,
    shoot_type_interest: f.shoot_type_interest, rough_dates: f.rough_dates, lead_notes: f.lead_notes,
    assigned_to: f.assigned_to, next_follow_up_at: nextFollowUp, follow_up_note: f.follow_up_note,
    created_by: user?.id ?? null,
  }).select("id").single();
  if (error) return { error: error.message };

  revalidatePath("/leads");
  revalidatePath("/home");
  return { ok: true, leadId: data.id };
}

export async function updateLead(id: number, formData: FormData): Promise<LeadFormState> {
  const f = readLeadForm(formData);
  const err = validate(f);
  if (err) return { error: err };

  const supabase = await supabaseServer();
  const nextFollowUp = f.next_follow_up_at ? new Date(`${f.next_follow_up_at}T09:00:00+05:30`).toISOString() : null;
  const { error } = await supabase.from("leads").update({
    name: f.name, company: f.company, phone: f.phone, email: f.email, source: f.source,
    referrer_name: f.referrer_name, instagram_handle: f.instagram_handle,
    shoot_type_interest: f.shoot_type_interest, rough_dates: f.rough_dates, lead_notes: f.lead_notes,
    assigned_to: f.assigned_to, next_follow_up_at: nextFollowUp, follow_up_note: f.follow_up_note,
  }).eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/leads");
  revalidatePath(`/leads/${id}`);
  revalidatePath("/home");
  return { ok: true, leadId: id };
}

/** Status transitions. 'converted' is never set here — only convertLeadToBooking sets it,
 * alongside the client/booking links it creates. */
export async function setLeadStatus(id: number, status: string, lostReason?: string): Promise<LeadFormState> {
  if (status === "converted") return { error: "Convert the lead to a booking instead of setting this status directly." };
  if (status === "lost" && !lostReason?.trim()) return { error: "Pick a lost reason" };

  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: before } = await supabase.from("leads").select("status").eq("id", id).maybeSingle();

  const { error } = await supabase.from("leads").update({
    status, lost_reason: status === "lost" ? lostReason!.trim() : null,
  }).eq("id", id);
  if (error) return { error: error.message };

  await supabase.from("lead_activities").insert({
    lead_id: id, kind: "status_change", created_by: user?.id ?? null,
    body: `${before?.status ?? "?"} → ${status}${status === "lost" ? ` (${lostReason!.trim()})` : ""}`,
  });

  revalidatePath("/leads");
  revalidatePath(`/leads/${id}`);
  revalidatePath("/home");
  return { ok: true };
}

export async function addActivity(leadId: number, kind: "call" | "message" | "note", body: string): Promise<LeadFormState> {
  if (!body.trim()) return { error: "Enter some text first" };
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from("lead_activities").insert({ lead_id: leadId, kind, body: body.trim(), created_by: user?.id ?? null });
  if (error) return { error: error.message };
  revalidatePath(`/leads/${leadId}`);
  return { ok: true };
}

/** LD-07: logs that the studio PDF/rate card was sent and through which channel. No actual file
 * is stored — no file-storage capability exists anywhere in the app yet, so this is tracking
 * only, deliberately deferred along with the real upload until that capability is built. */
export async function markPdfSent(leadId: number, channel: string): Promise<LeadFormState> {
  if (!channel) return { error: "Pick a channel" };
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: lead } = await supabase.from("leads").select("status").eq("id", leadId).maybeSingle();

  const update: { studio_pdf_sent_at: string; studio_pdf_sent_channel: string; status?: string } = {
    studio_pdf_sent_at: new Date().toISOString(), studio_pdf_sent_channel: channel,
  };
  if (lead && (lead.status === "new" || lead.status === "contacted")) update.status = "pdf_sent";

  const { error } = await supabase.from("leads").update(update).eq("id", leadId);
  if (error) return { error: error.message };

  await supabase.from("lead_activities").insert({
    lead_id: leadId, kind: "pdf_sent", created_by: user?.id ?? null, body: `Sent via ${channel}`,
  });

  revalidatePath(`/leads/${leadId}`);
  revalidatePath("/leads");
  return { ok: true };
}

export type ConvertFormState = { error?: string; ok?: boolean; bookingId?: number };

/** LD-06: find-or-create the client by mobile, then create an Enquiry booking through the same
 * create_booking RPC every other booking uses, so availability is checked exactly once, in the
 * one place that's allowed to check it. No pricing snapshot is computed here — an Enquiry from a
 * lead has no finalized package/add-ons/discount yet; staff fill that in when they firm up the
 * booking, same as any other Enquiry created straight from /bookings/new. */
export async function convertLeadToBooking(leadId: number, _prev: ConvertFormState, formData: FormData): Promise<ConvertFormState> {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();

  const mobile = String(formData.get("mobile") ?? "").trim();
  const contactName = String(formData.get("contact_name") ?? "").trim();
  const companyName = String(formData.get("company_name") ?? "").trim() || null;
  const email = String(formData.get("email") ?? "").trim() || null;
  const setIds = formData.getAll("set_ids").map(Number).filter((n) => Number.isFinite(n));
  const date = String(formData.get("date") ?? "");
  const startTime = String(formData.get("start_time") ?? "");
  const endTime = String(formData.get("end_time") ?? "");
  const callMinutes = Number(formData.get("call_minutes") ?? 60);
  const shootType = String(formData.get("shoot_type") ?? "other");
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!/^\+91[0-9]{10}$/.test(mobile)) return { error: "Mobile must be +91 followed by 10 digits" };
  if (!contactName) return { error: "Contact name is required" };
  if (setIds.length === 0) return { error: "Pick at least one set" };
  if (!date || !startTime || !endTime) return { error: "Pick a date, start and end time" };

  let { data: client } = await supabase.from("clients").select("id").eq("mobile", mobile).eq("active", true).maybeSingle();
  if (!client) {
    const { data: created, error: clientErr } = await supabase.from("clients").insert({
      client_type: companyName ? "company_no_gst" : "individual",
      company_name: companyName, contact_name: contactName, mobile, email, created_by: user?.id ?? null,
    }).select("id").single();
    if (clientErr) return { error: clientErr.message };
    client = created;
  }

  const startsAt = new Date(`${date}T${startTime}:00+05:30`).toISOString();
  const endsAt = new Date(`${date}T${endTime}:00+05:30`).toISOString();
  const { data: bookingRows, error: bookingErr } = await supabase.rpc("create_booking", {
    p_client_id: client.id, p_shoot_type: shootType, p_starts_at: startsAt, p_ends_at: endsAt,
    p_call_minutes: callMinutes, p_set_ids: setIds, p_status: "enquiry", p_notes: notes ?? undefined,
  });
  if (bookingErr) {
    if (bookingErr.message.includes("exclusion constraint") || bookingErr.message.includes("conflicting key")) {
      return { error: "That slot just got taken on one of the sets you picked — pick another time." };
    }
    return { error: bookingErr.message };
  }
  const booking = bookingRows?.[0];
  if (!booking) return { error: "Could not create the booking" };

  await supabase.from("leads").update({
    status: "converted", converted_client_id: client.id, converted_booking_id: booking.id,
  }).eq("id", leadId);
  await supabase.from("lead_activities").insert({
    lead_id: leadId, kind: "status_change", created_by: user?.id ?? null,
    body: `Converted to booking ${booking.booking_no}`,
  });

  revalidatePath("/leads");
  revalidatePath(`/leads/${leadId}`);
  revalidatePath("/bookings");
  revalidatePath("/calendar");
  revalidatePath("/home");
  redirect(`/bookings/${booking.id}`);
}
