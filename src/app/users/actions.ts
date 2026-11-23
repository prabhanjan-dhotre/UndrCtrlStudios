"use server";
// S21 Users — server actions. Authorization is double-enforced: the Edge Function checks the
// caller's Super Admin status itself (AU-01, AU-05), and direct table reads/writes still go
// through the signed-in user's own RLS-scoped client — nothing here trusts the UI alone.
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";

async function callAdminUsers(body: Record<string, unknown>) {
  const supabase = await supabaseServer();
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/admin-users`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session?.access_token ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY}`,
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "Request failed");
  return json as { ok?: boolean; user_id?: string; temp_password?: string };
}

export type CreateUserState = { error?: string; tempPassword?: string; userLogin?: string };

export async function createUser(_prev: CreateUserState, formData: FormData): Promise<CreateUserState> {
  const user_login = String(formData.get("user_login") ?? "").trim().toLowerCase();
  const full_name = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const mobile = String(formData.get("mobile") ?? "").trim() || null;
  const profile = String(formData.get("profile") ?? "");
  try {
    const result = await callAdminUsers({ action: "create_user", user_login, full_name, email, mobile, profile });
    revalidatePath("/users");
    return { tempPassword: result.temp_password, userLogin: user_login };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not create the user" };
  }
}

export async function setActive(userId: string, active: boolean): Promise<{ error?: string }> {
  try {
    await callAdminUsers({ action: "set_active", user_id: userId, active });
    revalidatePath("/users");
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not update the account" };
  }
}

export async function resetPassword(userId: string): Promise<{ error?: string; tempPassword?: string }> {
  try {
    const result = await callAdminUsers({ action: "reset_password", user_id: userId });
    revalidatePath("/users");
    return { tempPassword: result.temp_password };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not reset the password" };
  }
}
