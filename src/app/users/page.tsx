// S21 Users — list, create, deactivate/reactivate, reset password. Super Admin only (PRD §4);
// everyone else sees the "no permission" state (same pattern as canvas board S23).
import { supabaseServer } from "@/lib/supabase/server";
import { UsersClient } from "./users-client";

export default async function UsersPage() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return <NoPermission reason="You need to sign in to see Users." />;
  }

  const { data: myProfiles } = await supabase
    .from("user_profiles")
    .select("profiles(name)")
    .eq("user_id", user.id);
  const isSuperAdmin = (myProfiles ?? []).some((r) => (r.profiles as { name: string } | null)?.name === "Super Admin");

  if (!isSuperAdmin) {
    return <NoPermission reason="Your profile hides this module. Ask a founder if you need it." />;
  }

  const { data: users } = await supabase
    .from("app_users")
    .select("id, user_login, full_name, email, mobile, active, must_change_password, created_at, user_profiles(profiles(name))")
    .order("created_at", { ascending: true });

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, name")
    .eq("active", true)
    .order("id");

  const rows = (users ?? []).map((u) => ({
    id: u.id,
    user_login: u.user_login,
    full_name: u.full_name,
    email: u.email,
    mobile: u.mobile,
    active: u.active,
    must_change_password: u.must_change_password,
    created_at: u.created_at,
    profiles: (u.user_profiles ?? []).map((p) => (p.profiles as { name: string } | null)?.name).filter(Boolean) as string[],
  }));

  return <UsersClient initialUsers={rows} profiles={profiles ?? []} currentUserId={user.id} />;
}

function NoPermission({ reason }: { reason: string }) {
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 16 }}>
      <div style={{ textAlign: "center", maxWidth: 320 }}>
        <h1 style={{ font: "600 16px Inter", color: "#2A2120", margin: "0 0 8px" }}>You don&apos;t have access to Users</h1>
        <p style={{ font: "400 13px Inter", color: "#635B55", margin: 0 }}>{reason}</p>
      </div>
    </main>
  );
}
