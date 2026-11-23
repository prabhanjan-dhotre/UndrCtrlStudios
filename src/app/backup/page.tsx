// M8 backup — see src/app/backup/export/route.ts for what this is and, honestly, isn't yet.
import { supabaseServer } from "@/lib/supabase/server";
import Link from "next/link";
import { fmtDateTimeIST } from "@/lib/booking-ui";
import { RestoreDrill } from "./restore-client";

export default async function BackupPage() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: myProfiles } = await supabase.from("user_profiles").select("profiles(name)").eq("user_id", user.id);
  const isSuperAdmin = (myProfiles ?? []).some((r) => (r.profiles as { name: string } | null)?.name === "Super Admin");

  const { data: backupRow } = await supabase.from("settings").select("value").eq("key", "backup").maybeSingle();
  const lastExportAt = (backupRow?.value as { last_export_at?: string } | undefined)?.last_export_at ?? null;
  const lastRestoreAt = (backupRow?.value as { last_restore_at?: string } | undefined)?.last_restore_at ?? null;

  return (
    <main style={{ padding: 16, maxWidth: 640, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/home" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Home</Link>
      <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: "10px 0 16px" }}>Backup</h1>

      {!isSuperAdmin ? (
        <p style={{ font: "500 13px Inter", color: "#635B55" }}>Backups are visible to Super Admin only.</p>
      ) : (
        <>
          <section style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, background: "#fff", marginBottom: 14 }}>
            <p style={{ font: "400 13px Inter", color: "#2A2120", margin: "0 0 10px" }}>
              Last manual export: <strong>{lastExportAt ? fmtDateTimeIST(lastExportAt) : "never"}</strong>
            </p>
            <a href="/backup/export" style={{ height: 38, padding: "0 16px", display: "inline-flex", alignItems: "center", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 13px Inter", textDecoration: "none" }}>
              Download backup now (JSON)
            </a>
          </section>

          <section style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, background: "#fff", marginBottom: 14 }}>
            <p style={{ font: "400 13px Inter", color: "#2A2120", margin: 0 }}>
              Last restore drill: <strong>{lastRestoreAt ? fmtDateTimeIST(lastRestoreAt) : "never"}</strong>
            </p>
          </section>
          <RestoreDrill />

          <section style={{ border: "1px solid #F7E3C9", borderRadius: 10, padding: 16, background: "#FEFAF0" }}>
            <p style={{ font: "400 12.5px Inter", color: "#8A4B12", margin: 0 }}>
              This is a manual, on-demand export of the core tables — real protection, but not the automated, offsite
              pipeline the PRD specifies (GitHub Actions → Backblaze B2, a different company from the one holding the
              live data). That needs a Backblaze account and repository secrets to be set up by the founders; Supabase
              Pro&apos;s own daily backups (once the project is on a paid plan) cover the platform-level requirement in
              the meantime.
            </p>
          </section>
        </>
      )}
    </main>
  );
}
