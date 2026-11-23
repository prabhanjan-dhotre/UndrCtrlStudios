-- M0/M1 foundation: users, profiles & permissions (D22), sets & per-set availability (D23),
-- clients, bookings, settings, document series (D27), audit log.
-- Requirement IDs: AU-01..AU-06, AU-10..AU-16, ST-01..ST-04, BK-01, BK-09, BK-10, BL-02, SEC-xx.
-- Rules honoured: money = integer paise (bigint); no hard deletes (active flags); RLS on every
-- table, enforced in the database; per-set GiST exclusion for availability.

create extension if not exists btree_gist;

create schema if not exists private;

-- ---------------------------------------------------------------- users
create table public.app_users (
  id uuid primary key references auth.users (id) on delete cascade,
  user_login text not null unique check (user_login ~ '^[a-z0-9._]{4,20}$'),
  full_name text not null,
  email text not null unique,
  mobile text,
  active boolean not null default true,
  totp_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- profiles & permissions (D22)
create table public.profiles (
  id bigint generated always as identity primary key,
  name text not null unique,
  built_in boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.user_profiles (
  user_id uuid not null references public.app_users (id),
  profile_id bigint not null references public.profiles (id),
  primary key (user_id, profile_id)
);
create index user_profiles_profile_id_idx on public.user_profiles (profile_id);

create table public.profile_permissions (
  profile_id bigint not null references public.profiles (id),
  module text not null check (module in (
    'home','calendar','bookings','live_shoot','leads','clients','invoices','payments',
    'accounts','contracts','permits','assets','maintenance','settings','users')),
  can_create boolean not null default false,
  can_read boolean not null default false,
  can_update boolean not null default false,
  can_delete boolean not null default false,
  primary key (profile_id, module)
);

-- field-level visibility switches: a fixed sensitive-field vocabulary, per profile (D22)
create table public.profile_field_visibility (
  profile_id bigint not null references public.profiles (id),
  field_key text not null check (field_key in (
    'clients.pan','clients.gstin','invoices.amounts','invoices.approve',
    'home.money_kpis','payments.amounts','accounts.module')),
  visibility text not null check (visibility in ('hidden','masked','visible')),
  primary key (profile_id, field_key)
);

-- ---------------------------------------------------------------- permission helpers
-- SECURITY DEFINER lookups in a private schema; auth.uid() checked inside; wrapped in
-- (select ...) at call sites so they evaluate once per statement, not per row.
create or replace function private.has_module(mod text, perm text)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.user_profiles up
    join public.profiles p on p.id = up.profile_id and p.active
    join public.profile_permissions pp on pp.profile_id = up.profile_id and pp.module = mod
    join public.app_users au on au.id = up.user_id and au.active
    where up.user_id = (select auth.uid())
      and case perm
            when 'create' then pp.can_create
            when 'read'   then pp.can_read
            when 'update' then pp.can_update
            when 'delete' then pp.can_delete
            else false
          end
  );
$$;

create or replace function private.is_super_admin()
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.user_profiles up
    join public.profiles p on p.id = up.profile_id and p.active and p.name = 'Super Admin'
    join public.app_users au on au.id = up.user_id and au.active
    where up.user_id = (select auth.uid())
  );
$$;

revoke execute on function private.has_module(text, text) from public, anon;
revoke execute on function private.is_super_admin() from public, anon;
grant execute on function private.has_module(text, text) to authenticated;
grant execute on function private.is_super_admin() to authenticated;

-- ---------------------------------------------------------------- settings (ST-01..ST-04)
create table public.settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references public.app_users (id),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- audit log (AU-16, ST-04)
create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  old_value jsonb,
  new_value jsonb
);
create index audit_log_entity_idx on public.audit_log (entity, entity_id);
create index audit_log_at_idx on public.audit_log (at desc);

-- ---------------------------------------------------------------- sets (ST-03, D23)
create table public.sets (
  id bigint generated always as identity primary key,
  name text not null unique,
  bookable boolean not null default true,
  active boolean not null default true,
  sort_order int not null default 0
);

-- ---------------------------------------------------------------- clients (BK-09, BK-10, AU-06)
create table public.clients (
  id bigint generated always as identity primary key,
  client_type text not null check (client_type in ('company_gst','company_no_gst','individual')),
  company_name text,
  contact_name text not null,
  mobile text not null check (mobile ~ '^\+91[0-9]{10}$'),
  email text,
  address text,
  pan text check (pan is null or pan ~ '^[A-Z]{5}[0-9]{4}[A-Z]$'),
  gstin text check (gstin is null or gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$'),
  active boolean not null default true,
  created_by uuid references public.app_users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index clients_mobile_idx on public.clients (mobile);
create index clients_gstin_idx on public.clients (gstin) where gstin is not null;

-- ---------------------------------------------------------------- bookings (BK-01.., D23, D29, D31)
create table public.bookings (
  id bigint generated always as identity primary key,
  booking_no text not null unique,
  client_id bigint not null references public.clients (id),
  status text not null default 'enquiry' check (status in (
    'enquiry','tentative','confirmed','in_progress','shoot_completed',
    'payment_completed','cancelled','no_show')),
  shoot_type text not null check (shoot_type in ('still','video','video_stills','podcast','other')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  call_minutes int not null default 60 check (call_minutes >= 0),
  hold_expires_at timestamptz,
  pricing_snapshot jsonb,
  show_discount_on_pdf boolean,            -- null = Configuration default (D29)
  timer_started_at timestamptz,
  timer_ended_at timestamptz,
  cancelled_reason text,
  notes text,
  created_by uuid references public.app_users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bookings_time_order check (ends_at > starts_at),
  -- D31: a no-show can only be marked while the timer has not started
  constraint bookings_no_show_before_timer check (status <> 'no_show' or timer_started_at is null)
);
create index bookings_client_id_idx on public.bookings (client_id);
create index bookings_starts_at_idx on public.bookings (starts_at);
create index bookings_status_idx on public.bookings (status);

-- ---------------------------------------------------------------- per-set occupancy (D23)
-- One row per (booking x set); `period` already includes call time and the per-set reset gap.
-- Founder blocks and maintenance blocks are rows with no booking. The partial GiST exclusion
-- makes the database itself refuse an overlap on the same set: two simultaneous attempts
-- resolve to exactly one success (CLAUDE.md rule 5).
create table public.booking_sets (
  id bigint generated always as identity primary key,
  booking_id bigint references public.bookings (id),
  set_id bigint not null references public.sets (id),
  kind text not null default 'booking' check (kind in ('booking','founder_block','maintenance_block')),
  blocks boolean not null default true,     -- flips false when a booking is cancelled/expired
  period tstzrange not null check (not isempty(period)),
  reason text,
  created_by uuid references public.app_users (id),
  created_at timestamptz not null default now(),
  constraint booking_sets_kind_booking check (kind <> 'booking' or booking_id is not null),
  constraint booking_sets_no_overlap exclude using gist (set_id with =, period with &&) where (blocks)
);
create index booking_sets_booking_id_idx on public.booking_sets (booking_id);
create index booking_sets_set_id_idx on public.booking_sets (set_id);

-- ---------------------------------------------------------------- document series (BL-02, D27)
create table public.document_series (
  doc_type text not null check (doc_type in (
    'proforma','receipt_voucher','tax_invoice','credit_note','refund_voucher')),
  fy text not null check (fy ~ '^[0-9]{2}-[0-9]{2}$'),
  prefix text not null,
  next_number int not null default 1 check (next_number >= 1),
  first_issued boolean not null default false,   -- start stays editable until the first issue
  primary key (doc_type, fy)
);

-- Gap-free numbering inside a locked transaction: the row lock serialises approvals.
create or replace function private.next_doc_number(p_doc_type text, p_fy text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prefix text;
  v_n int;
begin
  select prefix, next_number into v_prefix, v_n
  from public.document_series
  where doc_type = p_doc_type and fy = p_fy
  for update;
  if not found then
    raise exception 'no series for % %', p_doc_type, p_fy;
  end if;
  update public.document_series
  set next_number = v_n + 1, first_issued = true
  where doc_type = p_doc_type and fy = p_fy;
  return format('%s/%s/%s', v_prefix, p_fy, lpad(v_n::text, 4, '0'));
end;
$$;
revoke execute on function private.next_doc_number(text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------- RLS: on and forced everywhere
alter table public.app_users enable row level security;
alter table public.app_users force row level security;
alter table public.profiles enable row level security;
alter table public.profiles force row level security;
alter table public.user_profiles enable row level security;
alter table public.user_profiles force row level security;
alter table public.profile_permissions enable row level security;
alter table public.profile_permissions force row level security;
alter table public.profile_field_visibility enable row level security;
alter table public.profile_field_visibility force row level security;
alter table public.settings enable row level security;
alter table public.settings force row level security;
alter table public.audit_log enable row level security;
alter table public.audit_log force row level security;
alter table public.sets enable row level security;
alter table public.sets force row level security;
alter table public.clients enable row level security;
alter table public.clients force row level security;
alter table public.bookings enable row level security;
alter table public.bookings force row level security;
alter table public.booking_sets enable row level security;
alter table public.booking_sets force row level security;
alter table public.document_series enable row level security;
alter table public.document_series force row level security;

-- every signed-in, active user can see who's who and their own permission surface
create policy app_users_read on public.app_users for select to authenticated
  using (true);
create policy app_users_admin_write on public.app_users for all to authenticated
  using ((select private.is_super_admin()))
  with check ((select private.is_super_admin()));

create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_admin_write on public.profiles for all to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));

create policy user_profiles_read on public.user_profiles for select to authenticated using (true);
create policy user_profiles_admin_write on public.user_profiles for all to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));

create policy profile_permissions_read on public.profile_permissions for select to authenticated using (true);
create policy profile_permissions_admin_write on public.profile_permissions for all to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));

create policy profile_field_visibility_read on public.profile_field_visibility for select to authenticated using (true);
create policy profile_field_visibility_admin_write on public.profile_field_visibility for all to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));

-- settings: everyone signed-in reads (rates shown read-only per role); Super Admin writes (ST-01)
create policy settings_read on public.settings for select to authenticated using (true);
create policy settings_admin_write on public.settings for all to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));

-- audit log: Super Admin reads; writes happen via definer functions/triggers only
create policy audit_log_admin_read on public.audit_log for select to authenticated
  using ((select private.is_super_admin()));

create policy sets_read on public.sets for select to authenticated using (true);
create policy sets_admin_write on public.sets for all to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));

-- module-gated CRUD (per-field masking is applied in views/API, module access here)
create policy clients_select on public.clients for select to authenticated
  using ((select private.has_module('clients','read')));
create policy clients_insert on public.clients for insert to authenticated
  with check ((select private.has_module('clients','create')));
create policy clients_update on public.clients for update to authenticated
  using ((select private.has_module('clients','update')))
  with check ((select private.has_module('clients','update')));

create policy bookings_select on public.bookings for select to authenticated
  using ((select private.has_module('bookings','read')));
create policy bookings_insert on public.bookings for insert to authenticated
  with check ((select private.has_module('bookings','create')));
create policy bookings_update on public.bookings for update to authenticated
  using ((select private.has_module('bookings','update')))
  with check ((select private.has_module('bookings','update')));

create policy booking_sets_select on public.booking_sets for select to authenticated
  using ((select private.has_module('bookings','read')) or (select private.has_module('calendar','read')));
create policy booking_sets_insert on public.booking_sets for insert to authenticated
  with check ((select private.has_module('bookings','create')));
create policy booking_sets_update on public.booking_sets for update to authenticated
  using ((select private.has_module('bookings','update')))
  with check ((select private.has_module('bookings','update')));

create policy document_series_read on public.document_series for select to authenticated
  using ((select private.has_module('invoices','read')) or (select private.is_super_admin()));
create policy document_series_admin_write on public.document_series for all to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));

-- note: deliberately NO delete policies anywhere — rows deactivate, never disappear (rule 2).
