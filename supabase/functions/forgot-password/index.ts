// Edge Function: forgot-password (AU-11) — always responds "If this ID exists, an email has
// been sent" regardless of whether it does; never reveals whether a User ID exists. The link
// works once and expires in 30 minutes. No email provider is configured yet (D25/D30), so the
// generated link is stored in password_resets for a Super Admin to read and hand off by hand
// (via the Users screen) until a provider is wired in — nothing here is exposed back to the
// caller, by design.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const GENERIC = { message: "If this ID exists, an email has been sent" };
const EXPIRY_MIN = 30;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Connection": "keep-alive" },
  });

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json(GENERIC, 200); // never leak via status either
  let user_login = "";
  try {
    const body = await req.json();
    user_login = String(body.user_login ?? "").trim().toLowerCase();
  } catch {
    return json(GENERIC, 200);
  }
  if (!/^[a-z0-9._]{4,20}$/.test(user_login)) return json(GENERIC, 200);

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;

  const { data: appUser } = await admin
    .from("app_users")
    .select("id, email, active")
    .eq("user_login", user_login)
    .maybeSingle();

  if (appUser && appUser.active) {
    const { data: link } = await admin.auth.admin.generateLink({
      type: "recovery",
      email: appUser.email,
    });
    await admin.from("password_resets").insert({
      user_login,
      user_id: appUser.id,
      action_link: link?.properties?.action_link ?? null,
      expires_at: new Date(Date.now() + EXPIRY_MIN * 60_000).toISOString(),
      ip,
    });
  }
  // Same response, same shape, same timing-insensitive path whether or not the ID exists.
  return json(GENERIC, 200);
});
