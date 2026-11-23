// Contract detail (PRD §9, CT-03..CT-07): view the frozen text, edit while draft, send, sign
// (with scan upload), waive, or void.
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { ContractDetailClient } from "./contract-detail-client";

export default async function ContractDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const contractId = Number(id);
  if (!Number.isFinite(contractId)) notFound();

  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: contract } = await supabase
    .from("contracts")
    .select(`id, contract_no, status, booking_id, frozen_body, sent_at, signed_at, signed_by_name,
      signed_scan_path, waived_reason, void_reason, created_at, bookings(booking_no, starts_at)`)
    .eq("id", contractId)
    .maybeSingle();
  if (!contract) notFound();

  const { data: myProfiles } = await supabase.from("user_profiles").select("profile_id, profiles(name)").eq("user_id", user.id);
  const isManagerOrAbove = (myProfiles ?? []).some((r) => {
    const n = (r.profiles as { name: string } | null)?.name;
    return n === "Super Admin" || n === "Studio Manager";
  });
  const myProfileIds = (myProfiles ?? []).map((p) => p.profile_id);
  const { data: perms } = myProfileIds.length
    ? await supabase.from("profile_permissions").select("can_update").eq("module", "contracts").in("profile_id", myProfileIds)
    : { data: [] };
  const canUpdate = (perms ?? []).some((p) => p.can_update);

  return (
    <ContractDetailClient
      contract={contract}
      booking={contract.bookings as unknown as { booking_no: string; starts_at: string }}
      canUpdate={canUpdate}
      isManagerOrAbove={isManagerOrAbove}
    />
  );
}
