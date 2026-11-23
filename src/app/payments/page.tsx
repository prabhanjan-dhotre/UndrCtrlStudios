// S-Payments (PRD §14): a studio-wide view of every payment, so Accounts can see pending
// cheques across all bookings at a glance rather than hunting through each invoice. Recording a
// payment itself still happens on the invoice it's against (/invoices/[id]) — PRD frames
// payments as always "against" a specific document, so there's no booking/invoice picker here.
import { supabaseServer } from "@/lib/supabase/server";
import { PaymentsClient } from "./payments-client";

export default async function PaymentsPage() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: myProfiles } = await supabase.from("user_profiles").select("profile_id").eq("user_id", user.id);
  const myProfileIds = (myProfiles ?? []).map((p) => p.profile_id);
  const { data: perms } = myProfileIds.length
    ? await supabase.from("profile_permissions").select("can_update").eq("module", "payments").in("profile_id", myProfileIds)
    : { data: [] };
  const canManage = (perms ?? []).some((p) => p.can_update);

  const { data: rows } = await supabase
    .from("payments")
    .select(`id, amount_paise, tds_paise, payment_date, mode, reference, status, reversed_reason, cash_limit_overridden,
      document_id, booking_id, bookings(booking_no), documents(doc_type, doc_number, client_snapshot)`)
    .order("created_at", { ascending: false });

  const payments = (rows ?? []).map((p) => {
    const d = p.documents as { doc_type: string; doc_number: string | null; client_snapshot: { company_name: string | null; contact_name: string } } | null;
    return {
      ...p,
      bookingNo: (p.bookings as { booking_no: string } | null)?.booking_no ?? null,
      docType: d?.doc_type ?? null,
      docNumber: d?.doc_number ?? null,
      clientLabel: d?.client_snapshot?.company_name ?? d?.client_snapshot?.contact_name ?? "—",
    };
  });

  return <PaymentsClient initialPayments={payments} canManage={canManage} />;
}
