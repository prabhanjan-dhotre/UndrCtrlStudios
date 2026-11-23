// M8/M9 — the restore counterpart to export/route.ts, scoped deliberately narrow: this is a
// disaster-recovery drill, not a sync tool. It only ever ADDS rows that are missing (upsert with
// ignoreDuplicates, keyed on each row's own id) — it never overwrites or deletes a row that's
// already live, so running it against a healthy database is a safe no-op rather than a way to
// silently clobber real data with stale backup contents. A ?confirm=0 (or omitted) call is a dry
// run: it reports how many rows each table would add, with no writes at all.
import { supabaseServer } from "@/lib/supabase/server";

// Dependency order matters for the FK columns each table carries (booking_id, document_id,
// maintenance_ticket_id, converted_client_id/converted_booking_id) — same order export's own
// table list implies, just safe to insert in. `payments` is deliberately excluded: unlike every
// other table here, it has no direct INSERT policy at all (record_payment, its only insert path,
// enforces the cash-limit override and status checks a plain restore would have to bypass) — so
// restoring payment history after a real disaster is a developer task against the database
// directly, not a self-service drill.
const RESTORE_ORDER = ["clients", "bookings", "documents", "contracts", "permits", "assets", "maintenance_tickets", "expenses", "leads"] as const;
const SKIPPED_TABLES = ["payments"] as const;

export async function POST(request: Request) {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { data: myProfiles } = await supabase.from("user_profiles").select("profiles(name)").eq("user_id", user.id);
  const isSuperAdmin = (myProfiles ?? []).some((r) => (r.profiles as { name: string } | null)?.name === "Super Admin");
  if (!isSuperAdmin) return new Response("Forbidden", { status: 403 });

  let body: { snapshot?: Record<string, unknown[]>; confirm?: boolean };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "That file isn't valid JSON" }, { status: 400 });
  }
  const snapshot = body.snapshot;
  if (!snapshot || typeof snapshot !== "object") return Response.json({ error: "No snapshot found in that file" }, { status: 400 });

  const results: { table: string; inThisFile: number; addedToLiveData: number; skipped?: string }[] = [];

  for (const table of SKIPPED_TABLES) {
    const rows = Array.isArray(snapshot[table]) ? (snapshot[table] as unknown[]) : [];
    results.push({ table, inThisFile: rows.length, addedToLiveData: 0, skipped: "Needs a developer — see the note on this page." });
  }

  for (const table of RESTORE_ORDER) {
    const rows = Array.isArray(snapshot[table]) ? (snapshot[table] as Record<string, unknown>[]) : [];
    if (rows.length === 0) { results.push({ table, inThisFile: 0, addedToLiveData: 0 }); continue; }

    if (!body.confirm) {
      results.push({ table, inThisFile: rows.length, addedToLiveData: 0 });
      continue;
    }

    const { count: before } = await supabase.from(table).select("id", { count: "exact", head: true });
    // Each table in RESTORE_ORDER has its own Insert type; the uploaded file's rows are only
    // known to be "whatever export/route.ts's select('*') produced" at runtime, so there's no
    // single static type to give this dynamically-chosen table — restore's own safety (additive
    // only, ignoreDuplicates) is enforced by Postgres via onConflict, not by this cast.
    const { error } = await supabase.from(table).upsert(rows as never[], { onConflict: "id", ignoreDuplicates: true });
    if (error) return Response.json({ error: `Restoring ${table} failed: ${error.message}`, partial: results }, { status: 400 });
    const { count: after } = await supabase.from(table).select("id", { count: "exact", head: true });
    results.push({ table, inThisFile: rows.length, addedToLiveData: (after ?? 0) - (before ?? 0) });
  }

  if (body.confirm) {
    const { data: backupRow } = await supabase.from("settings").select("value").eq("key", "backup").maybeSingle();
    const current = (backupRow?.value as Record<string, unknown>) ?? {};
    await supabase.from("settings").update({
      value: { ...current, last_restore_at: new Date().toISOString() }, updated_by: user.id,
    }).eq("key", "backup");

    await supabase.from("audit_log").insert({
      user_id: user.id, action: "backup.restore", entity: "settings", entity_id: "backup",
      new_value: { results },
    });
  }

  return Response.json({ dryRun: !body.confirm, results });
}
