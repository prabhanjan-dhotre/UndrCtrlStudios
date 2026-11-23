"use client";
import { useState } from "react";

type Result = { table: string; inThisFile: number; addedToLiveData: number; skipped?: string };

export function RestoreDrill() {
  const [file, setFile] = useState<File | null>(null);
  const [snapshot, setSnapshot] = useState<unknown>(null);
  const [dryRun, setDryRun] = useState<Result[] | null>(null);
  const [applied, setApplied] = useState<Result[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function pickFile(f: File) {
    setFile(f); setError(null); setDryRun(null); setApplied(null);
    try {
      const parsed = JSON.parse(await f.text());
      setSnapshot(parsed);
    } catch {
      setError("That file isn't valid JSON — pick a backup export from this app.");
      setSnapshot(null);
    }
  }

  async function runDry() {
    if (!snapshot) return;
    setPending(true); setError(null);
    const res = await fetch("/backup/restore", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ snapshot, confirm: false }) });
    const data = await res.json();
    setPending(false);
    if (!res.ok) return setError(data.error ?? "Dry run failed");
    setDryRun(data.results);
  }

  async function apply() {
    if (!snapshot) return;
    setPending(true); setError(null);
    const res = await fetch("/backup/restore", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ snapshot, confirm: true }) });
    const data = await res.json();
    setPending(false);
    if (!res.ok) return setError(data.error ?? "Restore failed");
    setApplied(data.results);
  }

  const totalMissing = dryRun?.reduce((sum, r) => sum + r.inThisFile, 0) ?? 0;

  return (
    <section style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, background: "#fff", marginBottom: 14 }}>
      <p style={{ font: "600 13px Inter", color: "#2A2120", margin: "0 0 4px" }}>Restore drill</p>
      <p style={{ font: "400 12.5px Inter", color: "#635B55", margin: "0 0 12px" }}>
        Pick a backup JSON file (from &quot;Download backup now&quot; above, on this project or a restored copy of it).
        This only ever <strong>adds</strong> rows that are missing from the live data, keyed by their original id — it
        never overwrites or deletes anything already here, so running it is safe to try any time. Payment history
        isn&apos;t included — restoring that after a real disaster needs a developer working directly against the
        database.
      </p>
      <input type="file" accept="application/json" onChange={(e) => { const f = e.target.files?.[0]; if (f) pickFile(f); }}
        style={{ font: "400 12.5px Inter" }} />
      {file ? <p style={{ font: "400 12px Inter", color: "#635B55", margin: "8px 0 0" }}>{file.name}</p> : null}
      {error ? <p role="alert" style={{ font: "500 12.5px Inter", color: "#8A2A20", margin: "8px 0 0" }}>{error}</p> : null}

      {snapshot && !dryRun && !applied ? (
        <button disabled={pending} onClick={runDry} style={{ ...btn, marginTop: 12 }}>
          {pending ? "Checking…" : "Check what would be restored"}
        </button>
      ) : null}

      {dryRun && !applied ? (
        <div style={{ marginTop: 12 }}>
          <ResultTable rows={dryRun} column="inThisFile" columnLabel="Rows in file" />
          <p style={{ font: "400 12.5px Inter", color: "#635B55", margin: "10px 0" }}>
            This is a dry run — nothing has been written yet.
            {totalMissing === 0 ? " Every row in this file already matches a live row by id." : ""}
          </p>
          <button disabled={pending} onClick={apply} style={{ ...btn, background: "#8A2A20", borderColor: "#8A2A20", color: "#fff" }}>
            {pending ? "Restoring…" : "Add missing rows to live data"}
          </button>
        </div>
      ) : null}

      {applied ? (
        <div style={{ marginTop: 12 }}>
          <ResultTable rows={applied} column="addedToLiveData" columnLabel="Rows added" />
          <p style={{ font: "500 12.5px Inter", color: "#1B5E3B", margin: "10px 0 0" }}>Done — logged to the audit log.</p>
        </div>
      ) : null}
    </section>
  );
}

function ResultTable({ rows, column, columnLabel }: { rows: Result[]; column: "inThisFile" | "addedToLiveData"; columnLabel: string }) {
  return (
    <table style={{ width: "100%", font: "400 12.5px Inter", color: "#2A2120", borderCollapse: "collapse" }}>
      <thead>
        <tr style={{ textAlign: "left", color: "#635B55" }}><th>Table</th><th style={{ textAlign: "right" }}>{columnLabel}</th></tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.table} style={{ borderTop: "1px solid #EFEDE8" }}>
            <td style={{ padding: "4px 0" }}>{r.table}{r.skipped ? <span style={{ color: "#8A4B12" }}> — {r.skipped}</span> : null}</td>
            <td style={{ textAlign: "right", fontWeight: r[column] > 0 ? 600 : 400 }}>{r.skipped ? "—" : r[column]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const btn: React.CSSProperties = { height: 34, padding: "0 14px", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 12.5px Inter", cursor: "pointer" };
