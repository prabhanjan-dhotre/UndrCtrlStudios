// BK-12 Shoot Sheet — one printable A4 page for the crew. Now includes the full shoot-brief
// field set (M2 finish) plus the M6 permit summary line (PM-05).
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { SHOOT_TYPE_LABEL, fmtDateIST, fmtTimeIST } from "@/lib/booking-ui";

export default async function ShootSheetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bookingId = Number(id);
  if (!Number.isFinite(bookingId)) notFound();

  const supabase = await supabaseServer();
  const { data: booking } = await supabase
    .from("bookings")
    .select(`booking_no, shoot_type, starts_at, ends_at, call_minutes, notes, status, clients(company_name, contact_name, mobile),
      green_room, equipment_notes, electricity_needed, electricity_notes, crew_size, people_on_set,
      food_on_set, smoke_haze, live_animals, alcohol`)
    .eq("id", bookingId)
    .maybeSingle();
  if (!booking) notFound();

  const { data: occupied } = await supabase
    .from("booking_sets")
    .select("sets(name)")
    .eq("booking_id", bookingId)
    .eq("kind", "booking");
  const setNames = (occupied ?? []).map((o) => (o.sets as { name: string } | null)?.name).filter(Boolean);

  const { data: permits } = await supabase.from("permits").select("responsible, status").eq("booking_id", bookingId);
  const permitLine = (permits ?? []).length
    ? `${(permits ?? []).every((p) => p.responsible === "client") ? "Client" : "Mixed"} responsible, ${(permits ?? []).filter((p) => p.status === "received").length} of ${(permits ?? []).length} received`
    : "No permit checklist";

  const client = booking.clients as { company_name: string | null; contact_name: string; mobile: string } | null;
  const callTime = new Date(new Date(booking.starts_at).getTime() - booking.call_minutes * 60_000).toISOString();
  const specialNeeds = [
    booking.food_on_set && "Food on set", booking.smoke_haze && "Smoke/haze", booking.live_animals && "Live animals", booking.alcohol && "Alcohol",
  ].filter(Boolean).join(", ") || "None noted";

  return (
    <main style={{ padding: 32, maxWidth: 720, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif", color: "#2A2120" }}>
      <style>{"@media print { body { margin: 0; } }"}</style>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "2px solid #2A2120", paddingBottom: 12, marginBottom: 16 }}>
        <div>
          <div style={{ font: "700 20px 'Baloo 2', system-ui" }}>Undr<span style={{ color: "#836536" }}>Ctrl</span> Studios</div>
          <div style={{ font: "600 13px Inter", color: "#635B55", marginTop: 2 }}>Shoot Sheet</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <code style={{ font: "600 15px monospace" }}>{booking.booking_no}</code>
          <div style={{ font: "400 11px Inter", color: "#635B55" }}>{fmtDateIST(booking.starts_at)}</div>
        </div>
      </div>

      <Grid>
        <Field label="Client" value={client?.company_name ?? client?.contact_name ?? "—"} />
        <Field label="Contact" value={`${client?.contact_name ?? "—"} · ${client?.mobile ?? "—"}`} />
        <Field label="Shoot type" value={SHOOT_TYPE_LABEL[booking.shoot_type] ?? booking.shoot_type} />
        <Field label="Status" value={booking.status} />
        <Field label="Call time" value={fmtTimeIST(callTime)} />
        <Field label="Shoot start" value={fmtTimeIST(booking.starts_at)} />
        <Field label="Shoot end" value={fmtTimeIST(booking.ends_at)} />
        <Field label="Sets" value={setNames.join(", ") || "—"} />
        <Field label="Green room" value={booking.green_room ? "Yes" : "No"} />
        <Field label="Electricity" value={booking.electricity_needed ? `Yes — ${booking.electricity_notes ?? ""}` : "No"} />
        <Field label="Crew / people on set" value={`${booking.crew_size ?? "—"} / ${booking.people_on_set ?? "—"}`} />
        <Field label="Special needs" value={specialNeeds} />
        <Field label="Permits" value={permitLine} />
      </Grid>

      {booking.equipment_notes ? (
        <div style={{ marginTop: 16 }}>
          <div style={{ font: "600 11px Inter", color: "#635B55", textTransform: "uppercase" }}>Equipment</div>
          <div style={{ font: "400 13px Inter", marginTop: 4 }}>{booking.equipment_notes}</div>
        </div>
      ) : null}
      {booking.notes ? (
        <div style={{ marginTop: 16 }}>
          <div style={{ font: "600 11px Inter", color: "#635B55", textTransform: "uppercase" }}>Notes</div>
          <div style={{ font: "400 13px Inter", marginTop: 4 }}>{booking.notes}</div>
        </div>
      ) : null}
    </main>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>{children}</div>;
}
function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ font: "600 10.5px Inter", color: "#635B55", textTransform: "uppercase", letterSpacing: "0.03em" }}>{label}</div>
      <div style={{ font: "500 14px Inter", marginTop: 2 }}>{value}</div>
    </div>
  );
}
