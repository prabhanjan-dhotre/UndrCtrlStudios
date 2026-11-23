// Shared gate for the accounts export route handlers: documents/payments RLS is keyed off
// invoices.read/payments.read (which Front Desk also holds), but these reports are an accounts
// concern (Super Admin + Accounts only per the permission matrix), so check that explicitly.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

export async function hasAccountsRead(supabase: SupabaseClient<Database>, userId: string): Promise<boolean> {
  const { data: myProfiles } = await supabase.from("user_profiles").select("profile_id").eq("user_id", userId);
  const myProfileIds = (myProfiles ?? []).map((p) => p.profile_id);
  if (myProfileIds.length === 0) return false;
  const { data: perms } = await supabase.from("profile_permissions").select("can_read").eq("module", "accounts").in("profile_id", myProfileIds);
  return (perms ?? []).some((p) => p.can_read);
}
