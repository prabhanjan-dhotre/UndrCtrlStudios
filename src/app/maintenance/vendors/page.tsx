// MT-03 vendor list.
import { supabaseServer } from "@/lib/supabase/server";
import { VendorsClient } from "./vendors-client";

export default async function VendorsPage() {
  const supabase = await supabaseServer();
  const { data: rows } = await supabase.from("vendors").select("id, name, trade, phone, email, gstin, active").order("name");
  return <VendorsClient initialVendors={rows ?? []} />;
}
