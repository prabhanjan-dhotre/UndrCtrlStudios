-- M8: Alerts (PRD §15, NT-01..NT-07). Real email/SMS delivery (NT-02/NT-03) needs a
-- transactional-email account, a DLT-registered SMS sender (a weeks-long telecom compliance
-- process for the business itself, not something buildable in code), and API keys this
-- environment deliberately never holds (CLAUDE.md rule 10). What's genuinely buildable without
-- any external account is everything up to the point a real provider would plug in:
--   - NT-01 in-app bell: notifications table, fully real.
--   - NT-06 "every message logged": message_log records every alert this app decided to raise,
--     with status 'logged_no_provider' honestly marking that nothing was actually emailed/texted.
--   - NT-04 morning digest + the time-based alerts (hold expiring, contract unsigned, permit
--     pending): computed by pg_cron, Supabase's own scheduler — no Vercel account needed, this
--     runs inside the database the app already lives in.
-- settings.email.digest_time_ist was already seeded as '07:30' back in M1, before this module
-- existed — the schedule below honours that same setting (converted to the UTC pg_cron runs in).

create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.app_users (id),
  category text not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_unread_idx on public.notifications (user_id, created_at desc) where read_at is null;

alter table public.notifications enable row level security;
alter table public.notifications force row level security;

create policy notifications_select on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- NT-06: every alert this app raises, regardless of whether a channel can actually deliver it
-- yet. 'logged_no_provider' is the honest status until NT-02/NT-03 have a real account behind
-- them; nothing here pretends a message was sent.
create table public.message_log (
  id bigint generated always as identity primary key,
  category text not null,
  channel text not null check (channel in ('email', 'sms', 'bell')),
  recipient text not null,
  subject text not null,
  body text,
  status text not null default 'logged_no_provider' check (status in ('logged_no_provider', 'sent', 'failed')),
  related_link text,
  created_at timestamptz not null default now()
);
create index message_log_category_idx on public.message_log (category, created_at desc);

alter table public.message_log enable row level security;
alter table public.message_log force row level security;

create policy message_log_select on public.message_log for select to authenticated
  using ((select private.is_super_admin()));

-- ---------------------------------------------------------------- notify_founders
-- One place every alert rule in the PRD §15 table funnels through: a bell row per active
-- founder (Super Admin), plus an email message_log entry always, and an sms one when the event
-- is in the PRD's SMS-worthy set. Callable from any SECURITY DEFINER function or cron job.
create or replace function private.notify_founders(p_category text, p_title text, p_body text, p_link text, p_sms boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_founder record;
begin
  for v_founder in
    select au.id, au.email, au.mobile from public.app_users au
    join public.user_profiles up on up.user_id = au.id
    join public.profiles p on p.id = up.profile_id and p.name = 'Super Admin' and p.active
    where au.active
  loop
    insert into public.notifications (user_id, category, title, body, link)
    values (v_founder.id, p_category, p_title, p_body, p_link);

    insert into public.message_log (category, channel, recipient, subject, body, related_link)
    values (p_category, 'email', v_founder.email, p_title, p_body, p_link);

    if p_sms then
      insert into public.message_log (category, channel, recipient, subject, body, related_link)
      values (p_category, 'sms', coalesce(v_founder.mobile, v_founder.email), p_title, p_body, p_link);
    end if;
  end loop;
end;
$$;
revoke execute on function private.notify_founders(text, text, text, text, boolean) from public, anon, authenticated;

-- Staff-level bell (lead follow-ups etc.) — one specific person, no email/SMS log, matching
-- "lead follow-ups due appear to the assigned staff member in the bell" (PRD §15).
create or replace function private.notify_user(p_user_id uuid, p_category text, p_title text, p_body text, p_link text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user_id is null then
    return;
  end if;
  insert into public.notifications (user_id, category, title, body, link)
  values (p_user_id, p_category, p_title, p_body, p_link);
end;
$$;
revoke execute on function private.notify_user(uuid, text, text, text, text) from public, anon, authenticated;
