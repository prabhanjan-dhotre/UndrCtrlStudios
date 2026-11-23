"use server";
// M8 NT-01 in-app bell. Writing a notification row happens server-side (private.notify_founders/
// notify_user, called from the RPCs and cron jobs) — this file only covers what the signed-in
// viewer does with their OWN rows, which plain RLS (`user_id = auth.uid()`) already gates.
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";

export async function markNotificationRead(id: number): Promise<{ error?: string }> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return {};
}

export async function markAllNotificationsRead(): Promise<{ error?: string }> {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return {};
}
