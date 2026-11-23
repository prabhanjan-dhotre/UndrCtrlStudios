// AS-06: export the register to CSV (opens directly in Excel).
import { supabaseServer } from "@/lib/supabase/server";
import { csvResponse } from "@/lib/csv";

export async function GET() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { data: rows } = await supabase
    .from("assets")
    .select("asset_tag, name, category, tracking_mode, quantity, location, purchase_date, purchase_value_paise, vendor, warranty_end, serial_number, condition, next_service_due, active")
    .order("asset_tag");

  const header = ["Tag", "Name", "Category", "Tracking", "Qty", "Location", "Purchase date", "Purchase value (₹)", "Vendor", "Warranty end", "Serial no.", "Condition", "Next service due", "Active"];
  const body = (rows ?? []).map((a) => [
    a.asset_tag, a.name, a.category, a.tracking_mode, a.quantity, a.location ?? "", a.purchase_date ?? "",
    a.purchase_value_paise ? (a.purchase_value_paise / 100).toFixed(2) : "", a.vendor ?? "", a.warranty_end ?? "",
    a.serial_number ?? "", a.condition, a.next_service_due ?? "", a.active ? "Yes" : "No",
  ]);

  return csvResponse("asset-register.csv", [header, ...body]);
}
