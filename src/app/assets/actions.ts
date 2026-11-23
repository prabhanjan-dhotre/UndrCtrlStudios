"use server";
// M7 Asset Register (PRD §11, AS-01..AS-06). create_asset is the only place a tag is assigned
// (locked counter, mirrors create_contract_draft); everything after that is a plain RLS-gated
// update — Studio Manager/Super Admin only, matching the permission matrix (Front Desk/Accounts
// are read-only on this module).
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { rupees } from "@/lib/money";

export type AssetFormState = { error?: string; ok?: boolean; assetId?: number };

function readAssetForm(formData: FormData) {
  return {
    name: String(formData.get("name") ?? "").trim(),
    category: String(formData.get("category") ?? "").trim(),
    tracking_mode: String(formData.get("tracking_mode") ?? "group"),
    quantity: Number(formData.get("quantity") ?? 1),
    location: String(formData.get("location") ?? "").trim() || null,
    purchase_date: String(formData.get("purchase_date") ?? "").trim() || null,
    purchase_value_rupees: formData.get("purchase_value_rupees") ? Number(formData.get("purchase_value_rupees")) : null,
    vendor: String(formData.get("vendor") ?? "").trim() || null,
    warranty_end: String(formData.get("warranty_end") ?? "").trim() || null,
    serial_number: String(formData.get("serial_number") ?? "").trim() || null,
    condition: String(formData.get("condition") ?? "good"),
    next_service_due: String(formData.get("next_service_due") ?? "").trim() || null,
    notes: String(formData.get("notes") ?? "").trim() || null,
  };
}

export async function createAsset(_prev: AssetFormState, formData: FormData): Promise<AssetFormState> {
  const f = readAssetForm(formData);
  if (!f.name) return { error: "Enter a name" };
  if (!f.category) return { error: "Pick a category" };

  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc("create_asset", {
    p_name: f.name, p_category: f.category, p_tracking_mode: f.tracking_mode, p_quantity: f.quantity,
    p_location: f.location ?? undefined, p_purchase_date: f.purchase_date ?? undefined,
    p_purchase_value_paise: f.purchase_value_rupees ? rupees(f.purchase_value_rupees) : undefined,
    p_vendor: f.vendor ?? undefined, p_warranty_end: f.warranty_end ?? undefined,
    p_serial_number: f.serial_number ?? undefined, p_condition: f.condition, p_notes: f.notes ?? undefined,
  });
  if (error) return { error: error.message };

  revalidatePath("/assets");
  return { ok: true, assetId: data ?? undefined };
}

export async function updateAsset(id: number, formData: FormData): Promise<AssetFormState> {
  const f = readAssetForm(formData);
  if (!f.name) return { error: "Enter a name" };
  if (!f.category) return { error: "Pick a category" };

  const supabase = await supabaseServer();
  const { error } = await supabase.from("assets").update({
    name: f.name, category: f.category, tracking_mode: f.tracking_mode, quantity: f.quantity,
    location: f.location, purchase_date: f.purchase_date,
    purchase_value_paise: f.purchase_value_rupees ? rupees(f.purchase_value_rupees) : null,
    vendor: f.vendor, warranty_end: f.warranty_end, serial_number: f.serial_number,
    condition: f.condition, next_service_due: f.next_service_due, notes: f.notes,
  }).eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/assets");
  revalidatePath(`/assets/${id}`);
  return { ok: true, assetId: id };
}

/** AS-01: never deleted, only deactivated. */
export async function deactivateAsset(id: number, active: boolean): Promise<AssetFormState> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("assets").update({ active }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/assets");
  revalidatePath(`/assets/${id}`);
  return { ok: true };
}

export async function attachAssetPhoto(id: number, path: string): Promise<AssetFormState> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("assets").update({ photo_path: path }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath(`/assets/${id}`);
  return { ok: true };
}

export async function attachAssetBill(id: number, path: string): Promise<AssetFormState> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("assets").update({ purchase_bill_path: path }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath(`/assets/${id}`);
  return { ok: true };
}
