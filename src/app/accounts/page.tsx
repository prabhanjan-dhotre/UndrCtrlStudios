// S-Accounts (PRD §14, AC-01..AC-06). Module-gated to Super Admin + Accounts per the
// permission matrix (Studio Manager/Front Desk have no access to this module at all).
import { supabaseServer } from "@/lib/supabase/server";
import { ageingBucket, daysSince } from "@/lib/ageing";
import { AccountsClient } from "./accounts-client";

function monthKey(iso: string): string {
  return iso.slice(0, 7); // "YYYY-MM"
}

export default async function AccountsPage() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: myProfiles } = await supabase.from("user_profiles").select("profile_id").eq("user_id", user.id);
  const myProfileIds = (myProfiles ?? []).map((p) => p.profile_id);
  const { data: perms } = myProfileIds.length
    ? await supabase.from("profile_permissions").select("can_read, can_create, can_update").eq("module", "accounts").in("profile_id", myProfileIds)
    : { data: [] };
  const canRead = (perms ?? []).some((p) => p.can_read);
  const canCreate = (perms ?? []).some((p) => p.can_create);
  const canUpdate = (perms ?? []).some((p) => p.can_update);

  if (!canRead) {
    return (
      <main style={{ padding: 16, maxWidth: 640, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
        <p style={{ font: "500 13px Inter", color: "#635B55" }}>Accounts is visible to Super Admin and Accounts staff only.</p>
      </main>
    );
  }

  const twelveMonthsAgo = new Date();
  twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 11);
  twelveMonthsAgo.setDate(1);

  const { data: invoices } = await supabase
    .from("documents")
    .select("id, doc_type, status, issued_at, taxable_paise, total_paise, gst, client_snapshot, bookings(booking_no)")
    .in("doc_type", ["tax_invoice", "proforma"])
    .eq("status", "issued")
    .gte("issued_at", twelveMonthsAgo.toISOString());

  const invoiceIds = (invoices ?? []).map((d) => d.id);
  const { data: payments } = invoiceIds.length
    ? await supabase.from("payments").select("document_id, amount_paise, tds_paise, payment_date, status").in("document_id", invoiceIds)
    : { data: [] };

  const { data: allIssuedForAgeing } = await supabase
    .from("documents")
    .select("id, doc_number, issued_at, total_paise, client_snapshot, bookings(booking_no)")
    .in("doc_type", ["tax_invoice", "proforma"])
    .eq("status", "issued");
  const ageingIds = (allIssuedForAgeing ?? []).map((d) => d.id);
  const { data: ageingPayments } = ageingIds.length
    ? await supabase.from("payments").select("document_id, amount_paise, tds_paise").eq("status", "cleared").in("document_id", ageingIds)
    : { data: [] };

  const { data: expenseRows } = await supabase
    .from("expenses")
    .select("id, expense_date, category, payee, amount_paise, gst_paise, payment_mode, is_capital, confirmed, bill_note, created_at")
    .eq("active", true)
    .order("expense_date", { ascending: false });

  const { data: categoriesRow } = await supabase.from("settings").select("value").eq("key", "expense_categories").maybeSingle();

  // Monthly P&L buckets: invoiced (taxable value of issued tax invoices only — per PRD, excludes
  // the advance invoice which isn't a tax invoice) vs received (actual cleared payments).
  const invoicedByMonth = new Map<string, number>();
  for (const d of invoices ?? []) {
    if (d.doc_type !== "tax_invoice" || !d.issued_at) continue;
    const k = monthKey(d.issued_at);
    invoicedByMonth.set(k, (invoicedByMonth.get(k) ?? 0) + d.taxable_paise);
  }
  const receivedByMonth = new Map<string, number>();
  for (const p of payments ?? []) {
    if (p.status !== "cleared") continue;
    const k = monthKey(p.payment_date);
    receivedByMonth.set(k, (receivedByMonth.get(k) ?? 0) + p.amount_paise + p.tds_paise);
  }
  const expensesByMonth = new Map<string, number>();
  for (const e of expenseRows ?? []) {
    if (e.is_capital) continue; // capital purchases don't hit the monthly P&L (PRD §14)
    const k = monthKey(e.expense_date);
    expensesByMonth.set(k, (expensesByMonth.get(k) ?? 0) + e.amount_paise);
  }
  const months: string[] = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(twelveMonthsAgo);
    d.setMonth(d.getMonth() + i);
    months.push(monthKey(d.toISOString()));
  }
  const monthly = months.map((m) => ({
    month: m, invoicedPaise: invoicedByMonth.get(m) ?? 0, receivedPaise: receivedByMonth.get(m) ?? 0, expensePaise: expensesByMonth.get(m) ?? 0,
  }));

  const gstCollected = (invoices ?? []).reduce((s, d) => s + (d.gst as { total: number }).total, 0);
  const gstPaid = (expenseRows ?? []).reduce((s, e) => s + e.gst_paise, 0);

  const settledByDoc = new Map<number, number>();
  for (const p of ageingPayments ?? []) settledByDoc.set(p.document_id, (settledByDoc.get(p.document_id) ?? 0) + p.amount_paise + p.tds_paise);
  const ageing = (allIssuedForAgeing ?? [])
    .map((d) => {
      const balance = d.total_paise - (settledByDoc.get(d.id) ?? 0);
      const ageDays = d.issued_at ? daysSince(d.issued_at) : 0;
      const client = d.client_snapshot as { company_name: string | null; contact_name: string };
      return {
        id: d.id, doc_number: d.doc_number, bookingNo: (d.bookings as { booking_no: string } | null)?.booking_no ?? null,
        clientLabel: client.company_name ?? client.contact_name, ageDays, bucket: ageingBucket(ageDays), balance,
      };
    })
    .filter((r) => r.balance > 0)
    .sort((a, b) => b.ageDays - a.ageDays);

  return (
    <AccountsClient
      monthly={monthly}
      gstCollectedPaise={gstCollected}
      gstPaidPaise={gstPaid}
      ageing={ageing}
      expenses={expenseRows ?? []}
      categories={(categoriesRow?.value as string[] | undefined) ?? []}
      canCreate={canCreate}
      canUpdate={canUpdate}
    />
  );
}
