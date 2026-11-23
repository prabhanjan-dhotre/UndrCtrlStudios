// AC-04: ageing list of unpaid invoices (0-7 / 8-30 / 31-60 / 60+ days), for the CA.
import { supabaseServer } from "@/lib/supabase/server";
import { csvResponse } from "@/lib/csv";
import { hasAccountsRead } from "@/lib/accounts-auth";
import { ageingBucket, daysSince } from "@/lib/ageing";
import { fmtDateIST } from "@/lib/booking-ui";

export async function GET() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (!(await hasAccountsRead(supabase, user.id))) return new Response("Forbidden", { status: 403 });

  const { data: docs } = await supabase
    .from("documents")
    .select("id, doc_number, issued_at, total_paise, client_snapshot, bookings(booking_no)")
    .in("doc_type", ["tax_invoice", "proforma"])
    .eq("status", "issued");

  const ids = (docs ?? []).map((d) => d.id);
  const { data: paymentRows } = ids.length
    ? await supabase.from("payments").select("document_id, amount_paise, tds_paise").eq("status", "cleared").in("document_id", ids)
    : { data: [] };
  const settled = new Map<number, number>();
  for (const p of paymentRows ?? []) settled.set(p.document_id, (settled.get(p.document_id) ?? 0) + p.amount_paise + p.tds_paise);

  const header = ["Doc No", "Booking", "Client", "Issued", "Days Old", "Bucket", "Total (₹)", "Balance Due (₹)"];
  const body = (docs ?? [])
    .map((d) => {
      const balance = d.total_paise - (settled.get(d.id) ?? 0);
      const ageDays = d.issued_at ? daysSince(d.issued_at) : 0;
      const client = d.client_snapshot as { company_name: string | null; contact_name: string };
      return { d, balance, ageDays, client };
    })
    .filter((r) => r.balance > 0)
    .sort((a, b) => b.ageDays - a.ageDays)
    .map(({ d, balance, ageDays, client }) => [
      d.doc_number ?? "", (d.bookings as { booking_no: string } | null)?.booking_no ?? "",
      client.company_name ?? client.contact_name, d.issued_at ? fmtDateIST(d.issued_at) : "",
      ageDays, ageingBucket(ageDays), (d.total_paise / 100).toFixed(2), (balance / 100).toFixed(2),
    ]);

  return csvResponse("ageing-unpaid-invoices.csv", [header, ...body]);
}
