"use server";
// M1 Client master (BK-09 duplicate warning, BK-10 GSTIN/PAN validation, AU-06 masked PAN with
// logged reveals). Module-level RLS (clients_select/insert/update) is the real gate; these
// actions add format validation and the audit trail a direct table write wouldn't give you.
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { isValidGstin, isValidPan, panFromGstin, panMatchesGstin } from "@/lib/gstin";

export type ClientFormState = { error?: string; warning?: string; ok?: boolean };

function readClientForm(formData: FormData) {
  return {
    client_type: String(formData.get("client_type") ?? ""),
    company_name: String(formData.get("company_name") ?? "").trim() || null,
    contact_name: String(formData.get("contact_name") ?? "").trim(),
    mobile: String(formData.get("mobile") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim() || null,
    address: String(formData.get("address") ?? "").trim() || null,
    pan: String(formData.get("pan") ?? "").trim().toUpperCase() || null,
    gstin: String(formData.get("gstin") ?? "").trim().toUpperCase() || null,
  };
}

function validate(f: ReturnType<typeof readClientForm>): string | null {
  if (!["company_gst", "company_no_gst", "individual"].includes(f.client_type)) return "Pick a client type";
  if (!f.contact_name) return "Contact name is required";
  if (!/^\+91[0-9]{10}$/.test(f.mobile)) return "Mobile must be +91 followed by 10 digits";
  if (f.client_type !== "individual" && !f.company_name) return "Company name is required for this client type";
  if (f.client_type === "company_gst") {
    if (!f.gstin || !isValidGstin(f.gstin)) return "Enter a valid 15-character GSTIN";
  }
  if (f.gstin && !isValidGstin(f.gstin)) return "GSTIN format looks wrong (15 characters, e.g. 27ABCDE1234F1Z5)";
  if (f.pan && !isValidPan(f.pan)) return "PAN format looks wrong (e.g. ABCDE1234F)";
  return null;
}

/** BK-09: non-blocking — tells the caller if the mobile is already on file for an active client. */
export async function checkDuplicateMobile(mobile: string): Promise<{ id: number; company_name: string | null; contact_name: string } | null> {
  const supabase = await supabaseServer();
  const { data } = await supabase
    .from("clients")
    .select("id, company_name, contact_name")
    .eq("mobile", mobile)
    .eq("active", true)
    .limit(1)
    .maybeSingle();
  return data ?? null;
}

export async function createClient(_prev: ClientFormState, formData: FormData): Promise<ClientFormState> {
  const f = readClientForm(formData);
  const err = validate(f);
  if (err) return { error: err };

  // BK-10: auto-fill PAN from GSTIN when blank; warn (never block) on a mismatch.
  let pan = f.pan;
  let warning: string | undefined;
  if (f.gstin && isValidGstin(f.gstin)) {
    const embedded = panFromGstin(f.gstin);
    if (!pan && embedded) pan = embedded;
    else if (pan && embedded && !panMatchesGstin(pan, f.gstin)) {
      warning = "The PAN you entered doesn't match the PAN embedded in the GSTIN — saved anyway, please double-check.";
    }
  }

  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from("clients").insert({
    client_type: f.client_type, company_name: f.company_name, contact_name: f.contact_name,
    mobile: f.mobile, email: f.email, address: f.address, pan, gstin: f.gstin,
    created_by: user?.id ?? null,
  });
  if (error) return { error: error.message.includes("clients_mobile") || error.message.includes("duplicate") ? "That mobile number is already on file." : error.message };
  revalidatePath("/clients");
  return { ok: true, warning };
}

export async function updateClient(id: number, formData: FormData): Promise<ClientFormState> {
  const f = readClientForm(formData);
  const err = validate(f);
  if (err) return { error: err };
  let pan = f.pan;
  let warning: string | undefined;
  if (f.gstin && isValidGstin(f.gstin) && pan && !panMatchesGstin(pan, f.gstin)) {
    warning = "The PAN doesn't match the PAN embedded in the GSTIN — saved anyway, please double-check.";
  }
  const supabase = await supabaseServer();
  const { error } = await supabase.from("clients").update({
    client_type: f.client_type, company_name: f.company_name, contact_name: f.contact_name,
    mobile: f.mobile, email: f.email, address: f.address, pan, gstin: f.gstin,
  }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/clients");
  return { ok: true, warning };
}

export async function setClientActive(id: number, active: boolean): Promise<ClientFormState> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("clients").update({ active }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/clients");
  return { ok: true };
}

/** AU-06: every full PAN reveal is logged. Fetched separately from the list so a masked-tier
 * viewer's bulk client list never carries the real PAN in its payload. */
export async function revealPan(id: number): Promise<{ pan: string | null; error?: string }> {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase.from("clients").select("pan").eq("id", id).maybeSingle();
  if (error) return { pan: null, error: error.message };
  await supabase.from("audit_log").insert({
    user_id: user?.id ?? null, action: "client.pan_reveal", entity: "clients", entity_id: String(id),
  });
  return { pan: data?.pan ?? null };
}
