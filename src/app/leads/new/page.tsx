// New lead (LD-01). Sources/assignees come from live Settings/app_users so founders can extend
// the source list without a code change.
import { supabaseServer } from "@/lib/supabase/server";
import { NewLeadClient } from "./new-lead-client";

export default async function NewLeadPage() {
  const supabase = await supabaseServer();
  const { data: sourcesRow } = await supabase.from("settings").select("value").eq("key", "lead_sources").maybeSingle();
  const sources = (sourcesRow?.value as string[] | undefined) ?? [];
  const { data: users } = await supabase.from("app_users").select("id, full_name").eq("active", true).order("full_name");

  return <NewLeadClient sources={sources} users={users ?? []} />;
}
