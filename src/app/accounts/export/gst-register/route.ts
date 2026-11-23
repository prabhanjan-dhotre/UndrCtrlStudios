// AC-05: GST sales register — invoice-wise taxable value, CGST, SGST, IGST, for the CA.
import { supabaseServer } from "@/lib/supabase/server";
import { csvResponse } from "@/lib/csv";
import { fmtDateIST } from "@/lib/booking-ui";
import { hasAccountsRead } from "@/lib/accounts-auth";

export async function GET() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (!(await hasAccountsRead(supabase, user.id))) return new Response("Forbidden", { status: 403 });

  const { data: rows } = await supabase
    .from("documents")
    .select("doc_number, issued_at, taxable_paise, gst, total_paise, client_snapshot, doc_type")
    .in("doc_type", ["tax_invoice", "proforma", "credit_note"])
    .eq("status", "issued")
    .order("issued_at");

  const header = ["Doc No", "Date", "Doc Type", "Client", "GSTIN", "Taxable (₹)", "CGST (₹)", "SGST (₹)", "IGST (₹)", "Total (₹)"];
  const body = (rows ?? []).map((d) => {
    const gst = d.gst as { cgst: number; sgst: number; igst: number };
    const client = d.client_snapshot as { company_name: string | null; contact_name: string; gstin: string | null };
    return [
      d.doc_number ?? "", d.issued_at ? fmtDateIST(d.issued_at) : "", d.doc_type,
      client.company_name ?? client.contact_name, client.gstin ?? "",
      (d.taxable_paise / 100).toFixed(2), (gst.cgst / 100).toFixed(2), (gst.sgst / 100).toFixed(2), (gst.igst / 100).toFixed(2),
      (d.total_paise / 100).toFixed(2),
    ];
  });

  return csvResponse("gst-sales-register.csv", [header, ...body]);
}
