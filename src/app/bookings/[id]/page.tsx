// S09 Booking detail (M2). Edit re-checks availability via update_booking_sets; cancel asks
// for a reason (enforced by the RPC, not just the UI). Confirmed/Cancelled stay gated to
// Studio Manager+ even though the buttons are only hidden here for Front Desk — the real gate
// is in the database (set_booking_status).
import { notFound } from "next/navigation";
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { BookingDetailClient } from "./booking-detail-client";

export default async function BookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bookingId = Number(id);
  if (!Number.isFinite(bookingId)) notFound();

  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: booking } = await supabase
    .from("bookings")
    .select(`id, booking_no, status, shoot_type, starts_at, ends_at, call_minutes, notes, hold_expires_at,
      cancelled_reason, created_at, pricing_snapshot, show_discount_on_pdf, timer_started_at, timer_ended_at,
      green_room, equipment_notes, electricity_needed, electricity_notes, crew_size, people_on_set,
      food_on_set, smoke_haze, live_animals, alcohol,
      clients(id, company_name, contact_name, mobile)`)
    .eq("id", bookingId)
    .maybeSingle();
  if (!booking) notFound();

  const { data: occupied } = await supabase
    .from("booking_sets")
    .select("set_id, sets(name)")
    .eq("booking_id", bookingId)
    .eq("kind", "booking");

  const { data: allSets } = await supabase.from("sets").select("id, name").eq("active", true).eq("bookable", true).order("sort_order");

  const { data: documents } = await supabase
    .from("documents")
    .select("id, doc_type, status, doc_number, total_paise")
    .eq("booking_id", bookingId)
    .order("created_at");

  const { data: contract } = await supabase
    .from("contracts")
    .select("id, contract_no, status, sent_at, signed_at, signed_by_name, void_reason, waived_reason")
    .eq("booking_id", bookingId).neq("status", "void")
    .order("created_at", { ascending: false }).limit(1).maybeSingle();

  const { data: permits } = await supabase
    .from("permits")
    .select("id, permit_type, needed, responsible, status, reference_no, valid_till, note, document_path")
    .eq("booking_id", bookingId).order("id");

  const { data: myProfiles } = await supabase.from("user_profiles").select("profile_id, profiles(name)").eq("user_id", user.id);
  const canManage = (myProfiles ?? []).some((r) => {
    const n = (r.profiles as { name: string } | null)?.name;
    return n === "Super Admin" || n === "Studio Manager";
  });
  const myIds = (myProfiles ?? []).map((p) => p.profile_id);
  const { data: perms } = myIds.length
    ? await supabase.from("profile_permissions").select("module, can_update, can_create").eq("module", "bookings").in("profile_id", myIds)
    : { data: [] };
  const canEdit = (perms ?? []).some((p) => p.can_update);

  const { data: permitPerms } = myIds.length
    ? await supabase.from("profile_permissions").select("can_update, can_create").eq("module", "permits").in("profile_id", myIds)
    : { data: [] };
  const canUpdatePermits = (permitPerms ?? []).some((p) => p.can_update);
  const canCreatePermits = (permitPerms ?? []).some((p) => p.can_create);

  const { data: permitTypesRow } = await supabase.from("settings").select("value").eq("key", "permit_types").maybeSingle();

  const { data: addOns } = await supabase.from("add_ons").select("id, name, unit, rate_paise, at_actuals").eq("active", true).order("sort_order");

  const client = booking.clients as { id: number; company_name: string | null; contact_name: string; mobile: string } | null;

  return (
    <main style={{ padding: 16, maxWidth: 720, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/bookings" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Bookings</Link>
      <BookingDetailClient
        booking={{
          id: booking.id, booking_no: booking.booking_no, status: booking.status, shoot_type: booking.shoot_type,
          starts_at: booking.starts_at, ends_at: booking.ends_at, call_minutes: booking.call_minutes,
          notes: booking.notes, hold_expires_at: booking.hold_expires_at, cancelled_reason: booking.cancelled_reason,
          pricing_snapshot: booking.pricing_snapshot as Record<string, unknown> | null,
          show_discount_on_pdf: booking.show_discount_on_pdf,
          green_room: booking.green_room, equipment_notes: booking.equipment_notes,
          electricity_needed: booking.electricity_needed, electricity_notes: booking.electricity_notes,
          crew_size: booking.crew_size, people_on_set: booking.people_on_set,
          food_on_set: booking.food_on_set, smoke_haze: booking.smoke_haze,
          live_animals: booking.live_animals, alcohol: booking.alcohol,
          timer_started_at: booking.timer_started_at, timer_ended_at: booking.timer_ended_at,
        }}
        client={client}
        occupiedSetIds={(occupied ?? []).map((o) => o.set_id)}
        occupiedSetNames={(occupied ?? []).map((o) => (o.sets as { name: string } | null)?.name ?? "").filter(Boolean)}
        allSets={allSets ?? []}
        canManage={canManage}
        canEdit={canEdit}
        addOns={addOns ?? []}
        documents={documents ?? []}
        contract={contract ?? null}
        permits={permits ?? []}
        canUpdatePermits={canUpdatePermits}
        canCreatePermits={canCreatePermits}
        permitTypes={(permitTypesRow?.value as string[] | undefined) ?? []}
      />
    </main>
  );
}
