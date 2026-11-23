-- M0: forced password change (AU-15) and password-reset plumbing (AU-11).
-- Requirement IDs: AU-11, AU-12, AU-15, AU-16.

alter table public.app_users
  add column must_change_password boolean not null default false;

-- Self-service: a signed-in user clears their own forced-change flag after setting a new
-- password. SECURITY DEFINER so RLS doesn't need a broad self-update policy on app_users;
-- auth.uid() scopes it to the caller's own row.
create or replace function public.clear_must_change_password()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.app_users
  set must_change_password = false, updated_at = now()
  where id = auth.uid();
end;
$$;
revoke all on function public.clear_must_change_password() from public, anon;
grant execute on function public.clear_must_change_password() to authenticated;

-- Password resets (AU-11): "If this ID exists, an email has been sent" always, regardless of
-- whether it does. No email provider is configured yet (D25/D30), so the generated recovery
-- link is held here for a Super Admin to read and hand off by hand until a provider exists.
-- No policy grants the requesting user's own session access to this table — only Super Admin
-- (for manual hand-off) and the service-role Edge Function can read/write it.
create table public.password_resets (
  id bigint generated always as identity primary key,
  user_login text not null,
  user_id uuid references public.app_users (id),
  action_link text,
  requested_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  ip text
);
create index password_resets_login_idx on public.password_resets (user_login, requested_at desc);
alter table public.password_resets enable row level security;
alter table public.password_resets force row level security;
create policy password_resets_admin_read on public.password_resets for select to authenticated
  using ((select private.is_super_admin()));
