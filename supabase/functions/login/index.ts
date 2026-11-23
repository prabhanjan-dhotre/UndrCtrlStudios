// Edge Function: login — staff sign in with a User ID, never an email.
// AU-10: the User-ID -> email lookup runs here with the service role and never reaches the
// browser; every failure returns ONE generic message. AU-12: 5 failures lock the ID 15 minutes
// (the response stays generic even while locked); a wrong TOTP code counts as a failure too.
// AU-17: two-step login via Supabase Auth's built-in TOTP MFA. If the account has a verified
// TOTP factor, the password step alone returns {requires_totp:true} and NO tokens — the browser
// never holds an AAL1 session. Submitting the right code completes mfa.challenge+verify in the
// SAME ephemeral client (never persisted), and only then are AAL2 tokens returned.
// NT-01/NT-02 (M8): "repeated failed logins" is Email yes, SMS no, Bell no (PRD §15 table) — the
// notify_founders call below passes p_bell:false. Fired exactly once per lockout, the moment the
// failure count crosses LOCK_AFTER, not on every attempt while already locked.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const GENERIC = { error: "User ID or password is incorrect" };
const BAD_CODE = { error: "That code is incorrect or has expired" };
const LOCK_WINDOW_MIN = 15;
const LOCK_AFTER = 5;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Connection": "keep-alive" },
  });

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json(GENERIC, 405);
  let user_login = "", password = "", totp_code = "";
  try {
    const body = await req.json();
    user_login = String(body.user_login ?? "").trim().toLowerCase();
    password = String(body.password ?? "");
    totp_code = String(body.totp_code ?? "").trim();
  } catch {
    return json(GENERIC, 400);
  }
  if (!/^[a-z0-9._]{4,20}$/.test(user_login) || password.length === 0) return json(GENERIC, 401);

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;

  const fail = async (body: unknown = GENERIC) => {
    await admin.from("login_attempts").insert({ user_login, success: false, ip });
    const since = new Date(Date.now() - LOCK_WINDOW_MIN * 60_000).toISOString();
    const { count: failCount } = await admin
      .from("login_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_login", user_login)
      .eq("success", false)
      .gte("at", since);
    if (failCount === LOCK_AFTER) {
      await admin.rpc("notify_founders", {
        p_category: "security.lockout",
        p_title: `Account locked: ${user_login}`,
        p_body: `${LOCK_AFTER} failed sign-in attempts for "${user_login}" in the last ${LOCK_WINDOW_MIN} minutes — the account is locked for ${LOCK_WINDOW_MIN} minutes.`,
        p_link: "/users",
        p_sms: false,
        p_bell: false,
      });
    }
    return json(body, 401);
  };

  // lockout check (AU-12)
  const since = new Date(Date.now() - LOCK_WINDOW_MIN * 60_000).toISOString();
  const { count } = await admin
    .from("login_attempts")
    .select("id", { count: "exact", head: true })
    .eq("user_login", user_login)
    .eq("success", false)
    .gte("at", since);
  if ((count ?? 0) >= LOCK_AFTER) return await fail();

  const { data: appUser } = await admin
    .from("app_users")
    .select("id, email, active")
    .eq("user_login", user_login)
    .maybeSingle();
  if (!appUser || !appUser.active) return await fail();

  // Fresh, request-scoped client — never persisted, never reaches the browser until we decide to.
  const anon = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { auth: { persistSession: false } },
  );
  const { data: signIn, error: signInErr } = await anon.auth.signInWithPassword({
    email: appUser.email,
    password,
  });
  if (signInErr || !signIn.session) return await fail();

  const { data: factorsData } = await anon.auth.mfa.listFactors();
  const totpFactor = factorsData?.totp?.find((f) => f.status === "verified");

  if (!totpFactor) {
    // No TOTP enrolled — password alone is sufficient (AU-17 is P1 to extend beyond the roles
    // that enforce it; enforcement that an account MUST enroll is a separate, app-level gate).
    await admin.from("login_attempts").insert({ user_login, success: true, ip });
    return json({
      access_token: signIn.session.access_token,
      refresh_token: signIn.session.refresh_token,
      expires_at: signIn.session.expires_at,
    });
  }

  if (!totp_code) {
    // Password correct, but a code is required — no tokens leave this function yet.
    return json({ requires_totp: true });
  }

  const { data: challenge, error: challengeErr } = await anon.auth.mfa.challenge({ factorId: totpFactor.id });
  if (challengeErr) return await fail(BAD_CODE);
  const { data: verify, error: verifyErr } = await anon.auth.mfa.verify({
    factorId: totpFactor.id,
    challengeId: challenge.id,
    code: totp_code,
  });
  if (verifyErr || !verify.access_token) return await fail(BAD_CODE);

  await admin.from("login_attempts").insert({ user_login, success: true, ip });
  return json({
    access_token: verify.access_token,
    refresh_token: verify.refresh_token,
    expires_at: verify.expires_at,
  });
});
