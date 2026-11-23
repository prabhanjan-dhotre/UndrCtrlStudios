"use client";
// First real file storage in this app (CT-05, CT-08, PM-03) — every earlier module deferred
// uploads for lack of a storage capability; Supabase Storage already exists for this project, so
// this uploads straight from the browser to a private bucket (RLS on storage.objects mirrors the
// owning table's own module permissions) and only reports the resulting path back to the caller,
// which then saves it via a normal server action. No proxying file bytes through a server action.
import { useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

const MAX_SIZE_MB = 10; // CT-05 / PM-03: PDF or image, up to 10 MB

export function FileUploadButton({ bucket, path, label, accept = "application/pdf,image/*", onUploaded }: {
  bucket: "contracts" | "permits" | "assets" | "maintenance"; path: string; label: string; accept?: string; onUploaded: (path: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setError(null);
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      setError(`File is larger than ${MAX_SIZE_MB} MB`);
      return;
    }
    setUploading(true);
    const ext = file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".")) : "";
    const fullPath = `${path}${ext}`;
    const { error: uploadError } = await supabaseBrowser().storage.from(bucket).upload(fullPath, file, { upsert: true });
    setUploading(false);
    if (uploadError) {
      setError(uploadError.message);
      return;
    }
    onUploaded(fullPath);
  }

  return (
    <div style={{ display: "inline-flex", flexDirection: "column", gap: 4 }}>
      <input ref={inputRef} type="file" accept={accept} style={{ display: "none" }}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleFile(f); }} />
      <button type="button" disabled={uploading} onClick={() => inputRef.current?.click()} style={btnSecondary}>
        {uploading ? "Uploading…" : label}
      </button>
      {error ? <span style={{ font: "500 11px Inter", color: "#8A2A20" }}>{error}</span> : null}
    </div>
  );
}

/** Buckets are private, so viewing a stored file needs a short-lived signed URL, generated
 * on demand with the viewer's own session (storage RLS still applies to who can get one). */
export function ViewFileLink({ bucket, path, label = "View" }: { bucket: "contracts" | "permits" | "assets" | "maintenance"; path: string; label?: string }) {
  const [error, setError] = useState<string | null>(null);
  async function open() {
    setError(null);
    const { data, error: urlError } = await supabaseBrowser().storage.from(bucket).createSignedUrl(path, 60);
    if (urlError || !data) { setError(urlError?.message ?? "Could not open the file"); return; }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }
  return (
    <span style={{ display: "inline-flex", flexDirection: "column", gap: 2 }}>
      <button type="button" onClick={open} style={linkBtn}>{label}</button>
      {error ? <span style={{ font: "500 11px Inter", color: "#8A2A20" }}>{error}</span> : null}
    </span>
  );
}

const btnSecondary: React.CSSProperties = { height: 32, padding: "0 12px", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 12px Inter", cursor: "pointer" };
const linkBtn: React.CSSProperties = { background: "none", border: "none", padding: 0, font: "600 12px Inter", color: "#836536", textDecoration: "underline", cursor: "pointer" };
