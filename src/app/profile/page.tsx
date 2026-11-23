// My Profile — change password, TOTP (AU-17), recent sign-ins (AU-16). Every signed-in role
// can reach this page.
import { supabaseServer } from "@/lib/supabase/server";
import { ProfileClient } from "./profile-client";

export default async function ProfilePage() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null; // middleware already redirects signed-out visitors to /login

  const { data: me } = await supabase
    .from("app_users")
    .select("full_name, user_login, email, totp_enabled")
    .eq("id", user.id)
    .maybeSingle();

  const { data: myProfiles } = await supabase
    .from("user_profiles")
    .select("profiles(name)")
    .eq("user_id", user.id);
  const profileNames = (myProfiles ?? [])
    .map((r) => (r.profiles as { name: string } | null)?.name)
    .filter(Boolean) as string[];

  const { data: signIns } = await supabase
    .from("login_attempts")
    .select("at, success, ip")
    .order("at", { ascending: false })
    .limit(10);

  return (
    <ProfileClient
      fullName={me?.full_name ?? ""}
      userLogin={me?.user_login ?? ""}
      email={me?.email ?? user.email ?? ""}
      profiles={profileNames}
      signIns={signIns ?? []}
    />
  );
}
