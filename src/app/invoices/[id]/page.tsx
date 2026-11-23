// Invoice/document detail (PRD §13): view lines, edit a final-invoice draft with a reason,
// Approve & Issue (founder-only), mark sent, discard a draft, create a credit note/refund
// voucher against an issued document, print view.
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { InvoiceDetailClient } from "./invoice-detail-client";

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const documentId = Number(id);
  if (!Number.isFinite(documentId)) notFound();

  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: doc } = await supabase
    .from("documents")
    .select(`id, doc_type, status, doc_number, fy, booking_id, client_snapshot, supersedes_document_id,
      lines, taxable_paise, gst, total_paise, round_off_paise, line_edits, notes,
      issued_at, sent_at, sent_channel, cancelled_reason, created_at,
      bookings(booking_no, starts_at, ends_at, shoot_type)`)
    .eq("id", documentId)
    .maybeSingle();
  if (!doc) notFound();

  const { data: myProfiles } = await supabase.from("user_profiles").select("profile_id, profiles(name)").eq("user_id", user.id);
  const isSuperAdmin = (myProfiles ?? []).some((r) => (r.profiles as { name: string } | null)?.name === "Super Admin");
  const myProfileIds = (myProfiles ?? []).map((p) => p.profile_id);
  const { data: perms } = myProfileIds.length
    ? await supabase.from("profile_permissions").select("can_update, can_create").eq("module", "invoices").in("profile_id", myProfileIds)
    : { data: [] };
  const canUpdate = (perms ?? []).some((p) => p.can_update);
  const canCreate = (perms ?? []).some((p) => p.can_create);

  const { data: paymentPerms } = myProfileIds.length
    ? await supabase.from("profile_permissions").select("can_create, can_update").eq("module", "payments").in("profile_id", myProfileIds)
    : { data: [] };
  const canRecordPayment = (paymentPerms ?? []).some((p) => p.can_create);
  const canManagePayment = (paymentPerms ?? []).some((p) => p.can_update);

  const { data: payments } = await supabase
    .from("payments")
    .select("id, amount_paise, tds_paise, payment_date, mode, reference, status, reversed_reason, cash_limit_overridden")
    .eq("document_id", documentId)
    .order("created_at", { ascending: false });

  const { data: identityRow } = await supabase.from("settings").select("value").eq("key", "studio_identity").maybeSingle();
  const placeholdersBlockBilling = Boolean((identityRow?.value as { placeholders?: boolean } | undefined)?.placeholders);

  const { data: related } = await supabase
    .from("documents")
    .select("id, doc_type, status, doc_number")
    .eq("booking_id", doc.booking_id)
    .neq("id", documentId)
    .order("created_at");

  return (
    <InvoiceDetailClient
      doc={{
        ...doc,
        client_snapshot: doc.client_snapshot as unknown as { contact_name: string; company_name: string | null; gstin: string | null; address: string | null },
        lines: doc.lines as Record<string, unknown>,
        gst: doc.gst as unknown as { mode: string; cgst: number; sgst: number; igst: number; total: number },
        line_edits: doc.line_edits as unknown as { field: string; old: number; new: number; reason: string; at: string }[],
      }}
      booking={doc.bookings as unknown as { booking_no: string; starts_at: string; ends_at: string; shoot_type: string }}
      isSuperAdmin={isSuperAdmin}
      canUpdate={canUpdate}
      canCreate={canCreate}
      placeholdersBlockBilling={placeholdersBlockBilling}
      related={related ?? []}
      payments={payments ?? []}
      canRecordPayment={canRecordPayment}
      canManagePayment={canManagePayment}
    />
  );
}
