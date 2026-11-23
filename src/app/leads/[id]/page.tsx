// Lead detail (LD-02..LD-07): edit, status timeline (LD-04), convert to booking (LD-06).
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { LeadDetailClient } from "./lead-detail-client";

export default async function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const leadId = Number(id);
  if (!Number.isFinite(leadId)) notFound();

  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: lead } = await supabase
    .from("leads")
    .select(`id, name, company, phone, email, source, referrer_name, instagram_handle, shoot_type_interest,
      rough_dates, lead_notes, assigned_to, status, next_follow_up_at, follow_up_note, lost_reason,
      studio_pdf_sent_at, studio_pdf_sent_channel, converted_client_id, converted_booking_id, created_at`)
    .eq("id", leadId)
    .maybeSingle();
  if (!lead) notFound();

  const { data: activities } = await supabase
    .from("lead_activities")
    .select("id, kind, body, created_at, app_users(full_name)")
    .eq("lead_id", leadId)
    .order("created_at", { ascending: false });

  const { data: myProfiles } = await supabase.from("user_profiles").select("profile_id").eq("user_id", user.id);
  const myProfileIds = (myProfiles ?? []).map((p) => p.profile_id);
  const { data: perms } = myProfileIds.length
    ? await supabase.from("profile_permissions").select("can_update").eq("module", "leads").in("profile_id", myProfileIds)
    : { data: [] };
  const canEdit = (perms ?? []).some((p) => p.can_update);

  const { data: sourcesRow } = await supabase.from("settings").select("value").eq("key", "lead_sources").maybeSingle();
  const { data: lostReasonsRow } = await supabase.from("settings").select("value").eq("key", "lost_reasons").maybeSingle();
  const { data: users } = await supabase.from("app_users").select("id, full_name").eq("active", true).order("full_name");
  const { data: sets } = await supabase.from("sets").select("id, name").eq("active", true).eq("bookable", true).order("sort_order");

  const { data: convertedBooking } = lead.converted_booking_id
    ? await supabase.from("bookings").select("id, booking_no").eq("id", lead.converted_booking_id).maybeSingle()
    : { data: null };

  return (
    <LeadDetailClient
      lead={lead}
      activities={(activities ?? []).map((a) => ({ ...a, authorName: (a.app_users as { full_name: string } | null)?.full_name ?? null }))}
      canEdit={canEdit}
      sources={(sourcesRow?.value as string[] | undefined) ?? []}
      lostReasons={(lostReasonsRow?.value as string[] | undefined) ?? []}
      users={users ?? []}
      sets={sets ?? []}
      convertedBooking={convertedBooking}
    />
  );
}
