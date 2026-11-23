// S12 Client detail: info + booking history + invoice history. The clients list page
// (clients-client.tsx) deferred this until M2/M5 existed to populate the history tabs — both do
// now, so this is just a read-focused detail view; editing the client itself still happens
// inline on the list (no need to duplicate that form here).
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { myFieldVisibility } from "@/lib/field-visibility";
import { maskPan } from "@/lib/gstin";
import { ClientDetailClient } from "./client-detail-client";

export default async function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const clientId = Number(id);
  if (!Number.isFinite(clientId)) notFound();

  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: client } = await supabase
    .from("clients")
    .select("id, client_type, company_name, contact_name, mobile, email, address, pan, gstin, active, created_at")
    .eq("id", clientId)
    .maybeSingle();
  if (!client) notFound();

  const panVisibility = await myFieldVisibility(supabase, user.id, "clients.pan");
  const pan = panVisibility === "hidden" ? null : panVisibility === "masked" ? (client.pan ? maskPan(client.pan) : null) : client.pan;

  const { data: bookings } = await supabase
    .from("bookings")
    .select("id, booking_no, status, shoot_type, starts_at, ends_at")
    .eq("client_id", clientId)
    .order("starts_at", { ascending: false });

  const { data: documents } = await supabase
    .from("documents")
    .select("id, doc_type, status, doc_number, total_paise, issued_at, created_at")
    .eq("client_id", clientId)
    .order("created_at", { ascending: false });

  return (
    <ClientDetailClient
      client={{ ...client, pan, panMasked: panVisibility === "masked" && Boolean(client.pan), panHidden: panVisibility === "hidden" }}
      bookings={bookings ?? []}
      documents={documents ?? []}
    />
  );
}
