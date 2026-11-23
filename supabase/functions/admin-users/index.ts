// Edge Function: admin-users — Super Admin creates staff accounts (AU-05, AU-15); nobody
// self-registers. Bootstrap rule: while app_users is empty, the first Super Admin may be
// created without a caller JWT (there is nobody to sign it); after that every call must carry
// the JWT of an active Super Admin. Temp passwords force a change at first login (AU-15 —
// must_change_password on app_users; cleared by public.clear_must_change_password() once the
// person sets their own password on /set-password).
//
// Actions: create_user | reset_password | set_active
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Connection": "keep-alive" },
  });

function randomTempPassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes)).replace(/[^A-Za-z0-9]/g, "").slice(0, 16) + "Aa1!";
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid body" }, 400);
  }
  const action = String(body.action ?? "");
  if (!["create_user", "reset_password", "set_active"].includes(action)) {
    return json({ error: "unknown action" }, 400);
  }

  // authorization: bootstrap only for the very first create_user while app_users is empty;
  // every other call (any action, any time) needs an active Super Admin's JWT.
  const { count } = await admin.from("app_users").select("id", { count: "exact", head: true });
  const isBootstrap = action === "create_user" && (count ?? 0) === 0;
  let callerId: string | null = null;
  if (!isBootstrap) {
    const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    const { data: caller } = await admin.auth.getUser(token);
    if (!caller?.user) return json({ error: "not authorized" }, 401);
    const { data: isAdmin } = await admin
      .from("user_profiles")
      .select("profile_id, profiles!inner(name, active), app_users!inner(active)")
      .eq("user_id", caller.user.id)
      .eq("profiles.name", "Super Admin")
      .eq("profiles.active", true)
      .eq("app_users.active", true)
      .limit(1);
    if (!isAdmin || isAdmin.length === 0) return json({ error: "not authorized" }, 403);
    callerId = caller.user.id;
  }

  if (action === "create_user") {
    const user_login = String(body.user_login ?? "").trim().toLowerCase();
    const full_name = String(body.full_name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const mobile = body.mobile ? String(body.mobile) : null;
    const profile = String(body.profile ?? "");
    const temp_password = String(body.temp_password ?? "") || randomTempPassword();
    if (!/^[a-z0-9._]{4,20}$/.test(user_login)) return json({ error: "bad user_login" }, 400);
    if (!full_name || !email.includes("@")) return json({ error: "bad name/email" }, 400);
    if (temp_password.length < 12) return json({ error: "password must be 12+ characters" }, 400);
    if (isBootstrap && profile !== "Super Admin") {
      return json({ error: "the first account must be a Super Admin" }, 400);
    }

    const { data: prof } = await admin.from("profiles").select("id").eq("name", profile).eq("active", true).maybeSingle();
    if (!prof) return json({ error: "unknown profile" }, 400);

    const { data: created, error: authErr } = await admin.auth.admin.createUser({
      email,
      password: temp_password,
      email_confirm: true,
      user_metadata: { user_login, must_change_password: true },
    });
    if (authErr || !created.user) return json({ error: authErr?.message ?? "auth create failed" }, 400);

    const { error: rowErr } = await admin.from("app_users").insert({
      id: created.user.id, user_login, full_name, email, mobile, must_change_password: true,
    });
    if (rowErr) {
      await admin.auth.admin.deleteUser(created.user.id); // roll back the half-made account
      return json({ error: rowErr.message }, 400);
    }
    await admin.from("user_profiles").insert({ user_id: created.user.id, profile_id: prof.id });
    await admin.from("audit_log").insert({
      user_id: callerId, action: "user.create", entity: "app_users", entity_id: created.user.id,
      new_value: { user_login, full_name, email, profile },
    });
    // NT-01/NT-02 (M8): "new admin user created" is Email yes, SMS no, Bell no (PRD §15 table).
    await admin.rpc("notify_founders", {
      p_category: "security.new_user",
      p_title: `New account created: ${user_login}`,
      p_body: `${full_name} (${user_login}) was added as ${profile}.`,
      p_link: "/users",
      p_sms: false,
      p_bell: false,
    });
    return json({ ok: true, user_id: created.user.id, temp_password });
  }

  if (action === "reset_password") {
    const user_id = String(body.user_id ?? "");
    if (!user_id) return json({ error: "user_id required" }, 400);
    const temp_password = randomTempPassword();
    const { error: authErr } = await admin.auth.admin.updateUserById(user_id, {
      password: temp_password,
      user_metadata: { must_change_password: true },
    });
    if (authErr) return json({ error: authErr.message }, 400);
    await admin.from("app_users").update({ must_change_password: true }).eq("id", user_id);
    await admin.from("audit_log").insert({
      user_id: callerId, action: "user.reset_password", entity: "app_users", entity_id: user_id,
    });
    return json({ ok: true, temp_password });
  }

  // set_active: deactivate/reactivate — never a hard delete (AU-05). The last active Super Admin
  // can be neither deactivated nor demoted; at least two founders must hold the role.
  const user_id = String(body.user_id ?? "");
  const active = Boolean(body.active);
  if (!user_id) return json({ error: "user_id required" }, 400);
  if (!active) {
    const { data: target } = await admin
      .from("user_profiles")
      .select("profiles!inner(name)")
      .eq("user_id", user_id)
      .eq("profiles.name", "Super Admin");
    if (target && target.length > 0) {
      const { count: activeAdmins } = await admin
        .from("user_profiles")
        .select("user_id, profiles!inner(name, active), app_users!inner(active)", { count: "exact", head: true })
        .eq("profiles.name", "Super Admin")
        .eq("profiles.active", true)
        .eq("app_users.active", true);
      if ((activeAdmins ?? 0) <= 1) {
        return json({ error: "the last active Super Admin cannot be deactivated" }, 400);
      }
    }
  }
  const { error: updErr } = await admin.from("app_users").update({ active }).eq("id", user_id);
  if (updErr) return json({ error: updErr.message }, 400);
  await admin.from("audit_log").insert({
    user_id: callerId, action: active ? "user.reactivate" : "user.deactivate",
    entity: "app_users", entity_id: user_id,
  });
  return json({ ok: true });
});
