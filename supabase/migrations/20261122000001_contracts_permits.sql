-- M6: Contracts and Permits (PRD §9, §10, CT-01..CT-08, PM-01..PM-06).
--
-- Unlike invoices/payments, nobody who can confirm a booking (Studio Manager/Super Admin) lacks
-- contracts.create or permits.create — so the auto-draft/auto-checklist path on Confirm is a
-- PLAIN RLS-gated insert from the app layer, no SECURITY DEFINER bypass needed. The one place
-- that still needs the locked-counter treatment is the contract NUMBER (CT-2026-0001) — gap-free
-- isn't a legal requirement here the way GST numbering is, but a lock still avoids two staff
-- confirming bookings at the same instant from colliding on one number.
--
-- CT-05/CT-08/PM-03 need real file storage for the first time in this app (every earlier module
-- deferred uploads) — two private Storage buckets are created here, with RLS on storage.objects
-- mirroring the owning table's own module permissions.

create table public.contract_number_counters (
  year text primary key check (year ~ '^[0-9]{4}$'),
  next_number int not null default 1 check (next_number >= 1)
);

create or replace function private.next_contract_number(p_year text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n int;
begin
  insert into public.contract_number_counters (year) values (p_year) on conflict (year) do nothing;
  select next_number into v_n from public.contract_number_counters where year = p_year for update;
  update public.contract_number_counters set next_number = v_n + 1 where year = p_year;
  return format('CT-%s-%s', p_year, lpad(v_n::text, 4, '0'));
end;
$$;
revoke execute on function private.next_contract_number(text) from public, anon, authenticated;

-- ---------------------------------------------------------------- contract_templates (CT-01, CT-06)
-- Editing never updates a row in place — it inserts a new version and flips is_current, so a
-- contract's own frozen_body (below) is never the only thing standing between an edit and a
-- signed agreement quietly changing meaning.
create table public.contract_templates (
  id bigint generated always as identity primary key,
  shoot_type text not null check (shoot_type in ('still', 'video', 'video_stills', 'podcast', 'other')),
  version int not null check (version >= 1),
  title text not null,
  body text not null,
  is_current boolean not null default true,
  created_by uuid references public.app_users (id),
  created_at timestamptz not null default now(),
  unique (shoot_type, version)
);
create unique index contract_templates_current_idx on public.contract_templates (shoot_type) where is_current;

alter table public.contract_templates enable row level security;
alter table public.contract_templates force row level security;

create policy contract_templates_select on public.contract_templates for select to authenticated
  using ((select private.has_module('contracts', 'read')));
create policy contract_templates_write on public.contract_templates for all to authenticated
  using ((select private.is_studio_manager_or_above()))
  with check ((select private.is_studio_manager_or_above()));

-- ---------------------------------------------------------------- contracts (CT-03..CT-07)
create table public.contracts (
  id bigint generated always as identity primary key,
  contract_no text not null unique,
  booking_id bigint not null references public.bookings (id),
  template_id bigint not null references public.contract_templates (id),
  status text not null default 'draft' check (status in ('draft', 'sent', 'signed', 'waived', 'void')),
  frozen_body text not null,
  merge_data jsonb not null,
  sent_at timestamptz,
  sent_by uuid references public.app_users (id),
  signed_at timestamptz,
  signed_by_name text,
  signed_scan_path text,
  waived_reason text,
  waived_by uuid references public.app_users (id),
  void_reason text,
  voided_by uuid references public.app_users (id),
  created_by uuid references public.app_users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contracts_signed_needs_proof check (status <> 'signed' or (signed_by_name is not null and signed_at is not null)),
  constraint contracts_waived_needs_reason check (status <> 'waived' or waived_reason is not null),
  constraint contracts_void_needs_reason check (status <> 'void' or void_reason is not null)
);
create index contracts_booking_idx on public.contracts (booking_id);

alter table public.contracts enable row level security;
alter table public.contracts force row level security;

create policy contracts_select on public.contracts for select to authenticated
  using ((select private.has_module('contracts', 'read')));
create policy contracts_insert on public.contracts for insert to authenticated
  with check ((select private.has_module('contracts', 'create')));
create policy contracts_update on public.contracts for update to authenticated
  using ((select private.has_module('contracts', 'update')))
  with check ((select private.has_module('contracts', 'update')));

create trigger contracts_audit_trigger
  after insert or update on public.contracts
  for each row execute function private.audit_row_change('contracts');

-- create_contract_draft: the only place a contract number is assigned (locked counter), so the
-- booking-confirm path in the app calls this instead of a plain insert. Still re-checks
-- contracts.create itself rather than relying on the caller already having passed it once.
create or replace function public.create_contract_draft(
  p_booking_id bigint,
  p_template_id bigint,
  p_frozen_body text,
  p_merge_data jsonb
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing bigint;
  v_no text;
  v_id bigint;
begin
  if not (select private.has_module('contracts', 'create')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  select id into v_existing from public.contracts where booking_id = p_booking_id and status <> 'void' limit 1;
  if v_existing is not null then
    return v_existing;
  end if;

  v_no := private.next_contract_number(to_char(now(), 'YYYY'));

  insert into public.contracts (contract_no, booking_id, template_id, frozen_body, merge_data, created_by)
  values (v_no, p_booking_id, p_template_id, p_frozen_body, p_merge_data, (select auth.uid()))
  returning id into v_id;

  return v_id;
end;
$$;
revoke execute on function public.create_contract_draft(bigint, bigint, text, jsonb) from public, anon;
grant execute on function public.create_contract_draft(bigint, bigint, text, jsonb) to authenticated;

-- ---------------------------------------------------------------- permits (PM-01..PM-06)
create table public.permits (
  id bigint generated always as identity primary key,
  booking_id bigint not null references public.bookings (id),
  permit_type text not null,
  needed text not null default 'tbc' check (needed in ('yes', 'no', 'tbc')),
  responsible text not null default 'client' check (responsible in ('client', 'studio')),
  status text not null default 'pending' check (status in ('not_required', 'pending', 'requested', 'received', 'rejected', 'expired')),
  reference_no text,
  valid_till date,
  note text,
  document_path text,
  created_by uuid references public.app_users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index permits_booking_idx on public.permits (booking_id);

alter table public.permits enable row level security;
alter table public.permits force row level security;

create policy permits_select on public.permits for select to authenticated
  using ((select private.has_module('permits', 'read')));
create policy permits_insert on public.permits for insert to authenticated
  with check ((select private.has_module('permits', 'create')));
create policy permits_update on public.permits for update to authenticated
  using ((select private.has_module('permits', 'update')))
  with check ((select private.has_module('permits', 'update')));

create trigger permits_audit_trigger
  after insert or update on public.permits
  for each row execute function private.audit_row_change('permits');

-- ---------------------------------------------------------------- storage (CT-05, CT-08, PM-03)
insert into storage.buckets (id, name, public)
values ('contracts', 'contracts', false), ('permits', 'permits', false)
on conflict (id) do nothing;

create policy contracts_storage_select on storage.objects for select to authenticated
  using (bucket_id = 'contracts' and (select private.has_module('contracts', 'read')));
create policy contracts_storage_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'contracts' and (select private.has_module('contracts', 'update')));

create policy permits_storage_select on storage.objects for select to authenticated
  using (bucket_id = 'permits' and (select private.has_module('permits', 'read')));
create policy permits_storage_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'permits' and (select private.has_module('permits', 'update')));
