-- M0/M1: My Profile recent sign-ins (AU-16), settings audit trail (ST-04), and a guard that
-- keeps a document series' start number editable only until its first issue (D27/G5).
-- TOTP itself (AU-17) uses Supabase Auth's built-in MFA (auth.mfa_factors) — nothing to add here.

-- A user may read their own login history, and only their own: scoped via their app_users row,
-- not the raw user_id (login_attempts has no user_id column — it's keyed by user_login, written
-- before we know whether the login succeeded).
create policy login_attempts_self_read on public.login_attempts for select to authenticated
  using (user_login = (select user_login from public.app_users where id = (select auth.uid())));

-- Settings changes are logged with old and new values (ST-04) — a trigger, not app code, so it
-- can never be skipped by a direct client write.
create or replace function private.audit_settings_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_log (user_id, action, entity, entity_id, old_value, new_value)
  values ((select auth.uid()), 'settings.update', 'settings', new.key, to_jsonb(old), to_jsonb(new));
  return new;
end;
$$;
create trigger settings_audit_trigger
  after update on public.settings
  for each row execute function private.audit_settings_change();

-- A document series' start number is editable only until that series' first issue (G5); once
-- first_issued flips true (set by private.next_doc_number on approval), next_number is frozen
-- except for the function itself advancing it by exactly one at a time.
create or replace function private.guard_document_series_start()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.first_issued and new.next_number <> old.next_number + 1 then
    raise exception 'next_number is frozen once a series has issued its first document (D27)';
  end if;
  return new;
end;
$$;
create trigger document_series_guard_trigger
  before update on public.document_series
  for each row execute function private.guard_document_series_start();
