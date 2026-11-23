// M8 backup, scoped honestly: the PRD's real pipeline (GitHub Actions -> Backblaze B2, a
// different company from the one holding the live data) needs a Backblaze account and repo
// secrets this environment doesn't have. Supabase Pro's own daily backups already cover the
// platform-level requirement once the project is upgraded (PRD §17 cost table). What this adds
// is a genuine, working manual export staff can run today: a JSON snapshot of the core
// business tables, downloaded straight from the browser, with last_export_at updated so Home's
// reminder (seeded back in M1, unused until now) reflects when one was last taken.
import { supabaseServer } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { data: myProfiles } = await supabase.from("user_profiles").select("profiles(name)").eq("user_id", user.id);
  const isSuperAdmin = (myProfiles ?? []).some((r) => (r.profiles as { name: string } | null)?.name === "Super Admin");
  if (!isSuperAdmin) return new Response("Forbidden", { status: 403 });

  const tables = ["clients", "bookings", "documents", "payments", "expenses", "contracts", "permits", "assets", "maintenance_tickets", "leads"] as const;
  const snapshot: Record<string, unknown> = { exported_at: new Date().toISOString() };
  for (const table of tables) {
    const { data } = await supabase.from(table).select("*");
    snapshot[table] = data ?? [];
  }

  const { data: backupRow } = await supabase.from("settings").select("value").eq("key", "backup").maybeSingle();
  const current = (backupRow?.value as Record<string, unknown>) ?? {};
  await supabase.from("settings").update({ value: { ...current, last_export_at: new Date().toISOString() }, updated_by: user.id }).eq("key", "backup");

  return new Response(JSON.stringify(snapshot, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="undrctrl-backup-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
