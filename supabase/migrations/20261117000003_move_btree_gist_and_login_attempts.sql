-- Advisor fix: extensions don't belong in public
alter extension btree_gist set schema extensions;

-- AU-12 lockout bookkeeping: written only by the login Edge Function (service role bypasses RLS);
-- no policies on purpose — invisible to every client role.
create table public.login_attempts (
  id bigint generated always as identity primary key,
  user_login text not null,
  at timestamptz not null default now(),
  success boolean not null,
  ip text
);
create index login_attempts_login_at_idx on public.login_attempts (user_login, at desc);
alter table public.login_attempts enable row level security;
alter table public.login_attempts force row level security;
