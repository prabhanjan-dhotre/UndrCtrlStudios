// AC-05: expense register export, for the CA.
import { supabaseServer } from "@/lib/supabase/server";
import { csvResponse } from "@/lib/csv";
import { hasAccountsRead } from "@/lib/accounts-auth";
import { fmtDateIST } from "@/lib/booking-ui";

export async function GET() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (!(await hasAccountsRead(supabase, user.id))) return new Response("Forbidden", { status: 403 });

  const { data: rows } = await supabase
    .from("expenses")
    .select("expense_date, category, payee, amount_paise, gst_paise, payment_mode, is_capital, confirmed")
    .eq("active", true)
    .order("expense_date");

  const header = ["Date", "Category", "Payee", "Amount (₹)", "GST (₹)", "Mode", "Capital?", "Confirmed?"];
  const body = (rows ?? []).map((e) => [
    fmtDateIST(e.expense_date), e.category, e.payee, (e.amount_paise / 100).toFixed(2), (e.gst_paise / 100).toFixed(2),
    e.payment_mode, e.is_capital ? "Yes" : "No", e.confirmed ? "Yes" : "No",
  ]);

  return csvResponse("expense-register.csv", [header, ...body]);
}
