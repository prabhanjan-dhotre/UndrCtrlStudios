// S-Invoices (M4/M5, PRD §13, BL-12). Outstanding now comes from real recorded payments
// (M5) — each issued invoice's balance is its total minus cleared payments against it, not the
// earlier best-effort "issued and not yet credited" proxy from before Payments existed.
import { supabaseServer } from "@/lib/supabase/server";
import { InvoicesClient } from "./invoices-client";

export default async function InvoicesPage() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: rows } = await supabase
    .from("documents")
    .select(`id, doc_type, status, doc_number, total_paise, issued_at, created_at, booking_id,
      bookings(booking_no), client_snapshot`)
    .order("created_at", { ascending: false });

  const documentIds = (rows ?? []).map((d) => d.id);
  const { data: paymentRows } = documentIds.length
    ? await supabase.from("payments").select("document_id, amount_paise, tds_paise, status").in("document_id", documentIds).eq("status", "cleared")
    : { data: [] };
  const settledByDoc = new Map<number, number>();
  for (const p of paymentRows ?? []) settledByDoc.set(p.document_id, (settledByDoc.get(p.document_id) ?? 0) + p.amount_paise + p.tds_paise);

  const documents = (rows ?? []).map((d) => ({
    ...d,
    bookingNo: (d.bookings as { booking_no: string } | null)?.booking_no ?? null,
    clientLabel: (d.client_snapshot as { company_name: string | null; contact_name: string })?.company_name
      ?? (d.client_snapshot as { contact_name: string })?.contact_name ?? "—",
    settledPaise: settledByDoc.get(d.id) ?? 0,
  }));

  return <InvoicesClient initialDocuments={documents} />;
}
