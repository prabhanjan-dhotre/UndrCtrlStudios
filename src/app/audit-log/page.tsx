// NT-07 "Audit log search by user, record and date | Super Admin" (PRD §15). Every module this
// build has shipped already writes to audit_log via private.audit_row_change — this is the
// first screen that actually reads it back.
import { supabaseServer } from "@/lib/supabase/server";
import { AuditLogClient } from "./audit-log-client";

export default async function AuditLogPage() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: myProfiles } = await supabase.from("user_profiles").select("profiles(name)").eq("user_id", user.id);
  const isSuperAdmin = (myProfiles ?? []).some((r) => (r.profiles as { name: string } | null)?.name === "Super Admin");
  if (!isSuperAdmin) {
    return (
      <main style={{ padding: 16, maxWidth: 640, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
        <p style={{ font: "500 13px Inter", color: "#635B55" }}>The audit log is visible to Super Admin only.</p>
      </main>
    );
  }

  // audit_log.user_id has no FK (it can outlive the user, or be null for system actions), so the
  // name lookup is a plain join in JS rather than a PostgREST embed.
  const { data: rows } = await supabase
    .from("audit_log")
    .select("id, at, user_id, action, entity, entity_id, old_value, new_value")
    .order("at", { ascending: false })
    .limit(500);

  const { data: users } = await supabase.from("app_users").select("id, full_name").order("full_name");
  const nameById = new Map((users ?? []).map((u) => [u.id, u.full_name]));

  return (
    <AuditLogClient
      initialRows={(rows ?? []).map((r) => ({ ...r, userName: (r.user_id && nameById.get(r.user_id)) || "System" }))}
      users={users ?? []}
    />
  );
}
