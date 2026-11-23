// S-Leads (M3, PRD §8). Module access is RLS-gated (private.has_module('leads', …)); this page
// just resolves whether the signed-in viewer can create/edit before handing off to the client.
import { supabaseServer } from "@/lib/supabase/server";
import { LeadsClient } from "./leads-client";

export default async function LeadsPage() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: myProfiles } = await supabase.from("user_profiles").select("profile_id").eq("user_id", user.id);
  const myProfileIds = (myProfiles ?? []).map((p) => p.profile_id);
  const { data: perms } = myProfileIds.length
    ? await supabase.from("profile_permissions").select("can_create").eq("module", "leads").in("profile_id", myProfileIds)
    : { data: [] };
  const canCreate = (perms ?? []).some((p) => p.can_create);

  const { data: rows } = await supabase
    .from("leads")
    .select("id, name, company, phone, email, source, status, next_follow_up_at, assigned_to, created_at, app_users!leads_assigned_to_fkey(full_name)")
    .eq("active", true)
    .order("created_at", { ascending: false });

  const leads = (rows ?? []).map((l) => ({
    ...l,
    assignedName: (l.app_users as { full_name: string } | null)?.full_name ?? null,
  }));

  return <LeadsClient initialLeads={leads} canCreate={canCreate} />;
}
