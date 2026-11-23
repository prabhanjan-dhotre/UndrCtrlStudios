-- Fix: two PRD §15 alert rows ("New admin user created / repeated failed logins" and "Backup
-- failed") are Email yes, Bell NO — notify_founders always wrote a bell row for every founder,
-- so it needs a way to skip that. Also: the two Edge Functions that raise these specific alerts
-- (login, admin-users) run as service_role, which had no grant on this function at all.
create or replace function private.notify_founders(
  p_category text, p_title text, p_body text, p_link text,
  p_sms boolean default false, p_bell boolean default true
)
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
    if p_bell then
      insert into public.notifications (user_id, category, title, body, link)
      values (v_founder.id, p_category, p_title, p_body, p_link);
    end if;

    insert into public.message_log (category, channel, recipient, subject, body, related_link)
    values (p_category, 'email', v_founder.email, p_title, p_body, p_link);

    if p_sms then
      insert into public.message_log (category, channel, recipient, subject, body, related_link)
      values (p_category, 'sms', coalesce(v_founder.mobile, v_founder.email), p_title, p_body, p_link);
    end if;
  end loop;
end;
$$;
revoke execute on function private.notify_founders(text, text, text, text, boolean, boolean) from public, anon, authenticated;
grant execute on function private.notify_founders(text, text, text, text, boolean, boolean) to service_role;
grant execute on function private.notify_user(uuid, text, text, text, text) to service_role;
