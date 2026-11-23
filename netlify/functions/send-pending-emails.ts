// M8/M9 — flushes the founder-alert emails private.notify_founders/run_scheduled_alerts already
// write to message_log (channel='email', status='logged_no_provider') but nothing ever sent.
// A Netlify Scheduled Function, not a Supabase Edge Function, because it's the one piece of this
// app that genuinely belongs to the HOST rather than the database: Netlify already runs on a
// timer with no pg_net/vault wiring needed, and the Resend key only ever has to live in one
// place (this function's own env), never touching Postgres or this repo (CLAUDE.md rule 10).
// Needs SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and RESEND_API_KEY as Netlify environment
// variables — see docs on deploying this app for where those come from.
import { createClient } from "@supabase/supabase-js";
import type { Config } from "@netlify/functions";

export default async () => {
  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  if (!supabaseUrl || !serviceKey || !resendKey) {
    console.log("send-pending-emails: missing config, skipping this run");
    return new Response("skipped — missing env", { status: 200 });
  }

  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const fromAddress = process.env.RESEND_FROM_ADDRESS || "UndrCtrl Studios <onboarding@resend.dev>";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  const { data: pending, error } = await supabase
    .from("message_log")
    .select("id, recipient, subject, body, related_link")
    .eq("channel", "email")
    .eq("status", "logged_no_provider")
    .order("created_at")
    .limit(50);
  if (error) { console.error("send-pending-emails: could not read message_log", error.message); return new Response("error", { status: 500 }); }
  if (!pending || pending.length === 0) return new Response("nothing pending", { status: 200 });

  let sent = 0, failed = 0;
  for (const row of pending) {
    const link = siteUrl && row.related_link ? `${siteUrl.replace(/\/$/, "")}${row.related_link}` : null;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${resendKey}` },
      body: JSON.stringify({
        from: fromAddress,
        to: [row.recipient],
        subject: row.subject,
        html: `<p>${row.body ?? ""}</p>${link ? `<p><a href="${link}">Open in UndrCtrl Studios</a></p>` : ""}`,
      }),
    });
    await supabase.from("message_log").update({ status: res.ok ? "sent" : "failed" }).eq("id", row.id);
    if (res.ok) sent++; else { failed++; console.error(`send-pending-emails: row ${row.id} failed`, await res.text()); }
  }
  return new Response(`sent ${sent}, failed ${failed}`, { status: 200 });
};

export const config: Config = { schedule: "*/5 * * * *" };
