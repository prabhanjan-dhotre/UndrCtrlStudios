"use server";

import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";

export type LoginState = { error?: string; requiresTotp?: boolean };

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const user_login = String(formData.get("user_login") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const totp_code = String(formData.get("totp_code") ?? "").trim();
  const generic = "User ID or password is incorrect"; // AU-10: one message, always

  if (!/^[a-z0-9._]{4,20}$/.test(user_login) || password.length < 1) return { error: generic };

  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY}`,
    },
    body: JSON.stringify({ user_login, password, totp_code: totp_code || undefined }),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as {
    access_token?: string; refresh_token?: string; requires_totp?: boolean; error?: string;
  };
  if (!res.ok) return { error: body.error ?? generic, requiresTotp: totp_code ? true : undefined };
  if (body.requires_totp) return { requiresTotp: true };
  if (!body.access_token || !body.refresh_token) return { error: generic };

  const supabase = await supabaseServer();
  const { error } = await supabase.auth.setSession({
    access_token: body.access_token,
    refresh_token: body.refresh_token,
  });
  if (error) return { error: generic };
  redirect("/home");
}

export async function signOut() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/login");
}
