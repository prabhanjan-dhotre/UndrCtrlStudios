-- M7: Fixed Assets and Maintenance (PRD §11-12, AS-01..AS-07, MT-01..MT-08).
--
-- booking_sets.kind already supports 'maintenance_block' (foundation migration, D23) and the
-- calendar already renders it by label — that groundwork was laid before this module existed.
-- A "Blocks Studio" ticket inserts a plain booking_sets row (booking_id null, same as a founder
-- block) rather than needing a new mechanism; the GiST exclusion constraint is the thing that
-- actually enforces "no double-booking the same set," so a block that truly overlaps a blocking
-- booking is refused outright by the database — the app surfaces the clash list BEFORE that
-- insert is attempted so staff aren't surprised by it (PRD's "warns... and lists clashing
-- bookings" reads as a pre-flight warning, not a second, weaker enforcement path).
--
-- MT-05's pre-filled expense reuses the `expenses` table from M5 directly (maintenance_ticket_id
-- column was already reserved there) — no new table needed for that link.

-- ---------------------------------------------------------------- assets (AS-01..AS-06)
create table public.asset_number_counters (
  id int primary key default 1 check (id = 1),
  next_number int not null default 1 check (next_number >= 1)
);
insert into public.asset_number_counters (id, next_number) values (1, 1);

create or replace function private.next_asset_tag()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n int;
begin
  select next_number into v_n from public.asset_number_counters where id = 1 for update;
  update public.asset_number_counters set next_number = v_n + 1 where id = 1;
  return format('UCS-AST-%s', lpad(v_n::text, 4, '0'));
end;
$$;
revoke execute on function private.next_asset_tag() from public, anon, authenticated;

create table public.assets (
  id bigint generated always as identity primary key,
  asset_tag text not null unique,
  name text not null,
  category text not null,
  tracking_mode text not null default 'group' check (tracking_mode in ('individual', 'group')),
  quantity int not null default 1 check (quantity >= 1),
  location text,
  purchase_date date,
  purchase_value_paise bigint,
  vendor text,
  purchase_bill_path text,
  warranty_end date,
  serial_number text,
  condition text not null default 'good' check (condition in ('new', 'good', 'fair', 'needs_repair', 'out_of_service', 'disposed')),
  photo_path text,
  next_service_due date,
  notes text,
  active boolean not null default true,
  created_by uuid references public.app_users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index assets_category_idx on public.assets (category);
create index assets_condition_idx on public.assets (condition);
create index assets_warranty_end_idx on public.assets (warranty_end) where warranty_end is not null;

alter table public.assets enable row level security;
alter table public.assets force row level security;

create policy assets_select on public.assets for select to authenticated
  using ((select private.has_module('assets', 'read')));
create policy assets_insert on public.assets for insert to authenticated
  with check ((select private.has_module('assets', 'create')));
create policy assets_update on public.assets for update to authenticated
  using ((select private.has_module('assets', 'update')))
  with check ((select private.has_module('assets', 'update')));

create trigger assets_audit_trigger
  after insert or update on public.assets
  for each row execute function private.audit_row_change('assets');

-- create_asset: the only place an asset tag is assigned (locked counter), mirroring
-- create_contract_draft's shape. RLS already gates the table directly, but the tag still needs
-- the lock the same way booking/contract numbers do.
create or replace function public.create_asset(
  p_name text, p_category text, p_tracking_mode text, p_quantity int, p_location text,
  p_purchase_date date, p_purchase_value_paise bigint, p_vendor text, p_warranty_end date,
  p_serial_number text, p_condition text, p_notes text
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tag text;
  v_id bigint;
begin
  if not (select private.has_module('assets', 'create')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  v_tag := private.next_asset_tag();
  insert into public.assets (
    asset_tag, name, category, tracking_mode, quantity, location, purchase_date, purchase_value_paise,
    vendor, warranty_end, serial_number, condition, notes, created_by
  ) values (
    v_tag, p_name, p_category, p_tracking_mode, p_quantity, p_location, p_purchase_date, p_purchase_value_paise,
    p_vendor, p_warranty_end, p_serial_number, p_condition, p_notes, (select auth.uid())
  )
  returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function public.create_asset(text, text, text, int, text, date, bigint, text, date, text, text, text) from public, anon;
grant execute on function public.create_asset(text, text, text, int, text, date, bigint, text, date, text, text, text) to authenticated;

-- ---------------------------------------------------------------- vendors (MT-03)
create table public.vendors (
  id bigint generated always as identity primary key,
  name text not null,
  trade text,
  phone text,
  email text,
  gstin text,
  active boolean not null default true,
  created_by uuid references public.app_users (id),
  created_at timestamptz not null default now()
);

alter table public.vendors enable row level security;
alter table public.vendors force row level security;

create policy vendors_select on public.vendors for select to authenticated
  using ((select private.has_module('maintenance', 'read')));
create policy vendors_insert on public.vendors for insert to authenticated
  with check ((select private.has_module('maintenance', 'create')));
create policy vendors_update on public.vendors for update to authenticated
  using ((select private.has_module('maintenance', 'update')))
  with check ((select private.has_module('maintenance', 'update')));

-- ---------------------------------------------------------------- maintenance_tickets (MT-01..MT-07)
create table public.maintenance_number_counters (
  year text primary key check (year ~ '^[0-9]{4}$'),
  next_number int not null default 1 check (next_number >= 1)
);

create or replace function private.next_maintenance_number(p_year text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n int;
begin
  insert into public.maintenance_number_counters (year) values (p_year) on conflict (year) do nothing;
  select next_number into v_n from public.maintenance_number_counters where year = p_year for update;
  update public.maintenance_number_counters set next_number = v_n + 1 where year = p_year;
  return format('MT-%s-%s', p_year, lpad(v_n::text, 4, '0'));
end;
$$;
revoke execute on function private.next_maintenance_number(text) from public, anon, authenticated;

create table public.maintenance_tickets (
  id bigint generated always as identity primary key,
  ticket_no text not null unique,
  title text not null,
  description text,
  photo_paths jsonb not null default '[]'::jsonb,
  asset_id bigint references public.assets (id),
  priority text not null check (priority in ('low', 'normal', 'urgent', 'blocks_studio')),
  trigger text not null check (trigger in ('staff_report', 'breakdown', 'scheduled_service', 'damage_during_booking')),
  related_booking_id bigint references public.bookings (id),
  status text not null default 'reported' check (status in ('reported', 'assigned', 'in_progress', 'resolved', 'closed')),
  vendor_id bigint references public.vendors (id),
  expected_date date,
  cost_estimate_paise bigint,
  final_cost_paise bigint,
  bill_path text,
  block_set_ids bigint[],
  block_period tstzrange,
  expense_id bigint references public.expenses (id),
  created_by uuid references public.app_users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint maintenance_tickets_closed_needs_cost check (status <> 'closed' or final_cost_paise is not null)
);
create index maintenance_tickets_asset_idx on public.maintenance_tickets (asset_id);
create index maintenance_tickets_status_idx on public.maintenance_tickets (status);

alter table public.maintenance_tickets enable row level security;
alter table public.maintenance_tickets force row level security;

create policy maintenance_tickets_select on public.maintenance_tickets for select to authenticated
  using ((select private.has_module('maintenance', 'read')));
create policy maintenance_tickets_insert on public.maintenance_tickets for insert to authenticated
  with check ((select private.has_module('maintenance', 'create')));
create policy maintenance_tickets_update on public.maintenance_tickets for update to authenticated
  using ((select private.has_module('maintenance', 'update')))
  with check ((select private.has_module('maintenance', 'update')));

create trigger maintenance_tickets_audit_trigger
  after insert or update on public.maintenance_tickets
  for each row execute function private.audit_row_change('maintenance_tickets');

-- MT-02: "who and when at every change" — a visible timeline distinct from the generic
-- audit_log, same pattern as lead_activities.
create table public.maintenance_ticket_events (
  id bigint generated always as identity primary key,
  ticket_id bigint not null references public.maintenance_tickets (id),
  from_status text,
  to_status text not null,
  note text,
  created_by uuid references public.app_users (id),
  created_at timestamptz not null default now()
);
create index maintenance_ticket_events_ticket_idx on public.maintenance_ticket_events (ticket_id, created_at);

alter table public.maintenance_ticket_events enable row level security;
alter table public.maintenance_ticket_events force row level security;

create policy maintenance_ticket_events_select on public.maintenance_ticket_events for select to authenticated
  using ((select private.has_module('maintenance', 'read')));
create policy maintenance_ticket_events_insert on public.maintenance_ticket_events for insert to authenticated
  with check ((select private.has_module('maintenance', 'create')) or (select private.has_module('maintenance', 'update')));

-- create_ticket: the only place a ticket number is assigned (locked counter). The blocks-studio
-- calendar block (if any) is written in the SAME transaction as the ticket row, so a clash that
-- trips the GiST exclusion constraint rolls back the whole ticket — never a numbered ticket left
-- behind with no actual block.
create or replace function public.create_maintenance_ticket(
  p_title text, p_description text, p_asset_id bigint, p_priority text, p_trigger text,
  p_related_booking_id bigint, p_block_set_ids bigint[], p_block_starts_at timestamptz, p_block_ends_at timestamptz
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_no text;
  v_id bigint;
  v_period tstzrange;
  v_set_id bigint;
begin
  if not (select private.has_module('maintenance', 'create')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  v_no := private.next_maintenance_number(to_char(now(), 'YYYY'));

  if p_priority = 'blocks_studio' and p_block_set_ids is not null and array_length(p_block_set_ids, 1) > 0 then
    v_period := tstzrange(p_block_starts_at, p_block_ends_at, '[)');
  end if;

  insert into public.maintenance_tickets (
    ticket_no, title, description, asset_id, priority, trigger, related_booking_id,
    block_set_ids, block_period, created_by
  ) values (
    v_no, p_title, p_description, p_asset_id, p_priority, p_trigger, p_related_booking_id,
    case when v_period is not null then p_block_set_ids else null end, v_period, (select auth.uid())
  )
  returning id into v_id;

  insert into public.maintenance_ticket_events (ticket_id, from_status, to_status, note, created_by)
  values (v_id, null, 'reported', 'Ticket created', (select auth.uid()));

  if v_period is not null then
    foreach v_set_id in array p_block_set_ids loop
      insert into public.booking_sets (set_id, kind, blocks, period, reason, created_by)
      values (v_set_id, 'maintenance_block', true, v_period, format('Maintenance: %s (%s)', p_title, v_no), (select auth.uid()));
    end loop;
  end if;

  return v_id;
end;
$$;
revoke execute on function public.create_maintenance_ticket(text, text, bigint, text, text, bigint, bigint[], timestamptz, timestamptz) from public, anon;
grant execute on function public.create_maintenance_ticket(text, text, bigint, text, text, bigint, bigint[], timestamptz, timestamptz) to authenticated;

-- set_ticket_status: every transition logs who/when (MT-02). Closing creates a pre-filled
-- expense (MT-05) in the SAME call so a ticket is never left "closed" with no expense trace.
create or replace function public.set_ticket_status(
  p_ticket_id bigint, p_status text, p_note text,
  p_vendor_id bigint, p_expected_date date, p_cost_estimate_paise bigint,
  p_final_cost_paise bigint, p_bill_path text
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ticket public.maintenance_tickets;
  v_expense_id bigint;
begin
  if not (select private.has_module('maintenance', 'update')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  select * into v_ticket from public.maintenance_tickets where id = p_ticket_id for update;
  if v_ticket.id is null then
    raise exception 'ticket not found';
  end if;
  if v_ticket.status = 'closed' then
    raise exception 'a closed ticket cannot change status';
  end if;

  if p_status = 'closed' and p_final_cost_paise is null then
    raise exception 'a final cost is required to close a ticket';
  end if;

  update public.maintenance_tickets set
    status = p_status,
    vendor_id = coalesce(p_vendor_id, vendor_id),
    expected_date = coalesce(p_expected_date, expected_date),
    cost_estimate_paise = coalesce(p_cost_estimate_paise, cost_estimate_paise),
    final_cost_paise = coalesce(p_final_cost_paise, final_cost_paise),
    bill_path = coalesce(p_bill_path, bill_path),
    updated_at = now()
  where id = p_ticket_id;

  insert into public.maintenance_ticket_events (ticket_id, from_status, to_status, note, created_by)
  values (p_ticket_id, v_ticket.status, p_status, p_note, (select auth.uid()));

  if p_status = 'closed' then
    insert into public.expenses (
      expense_date, category, payee, amount_paise, payment_mode, is_capital,
      maintenance_ticket_id, bill_note, confirmed, created_by
    ) values (
      current_date, 'Repairs and maintenance',
      coalesce((select name from public.vendors where id = v_ticket.vendor_id), 'Vendor'),
      p_final_cost_paise, 'bank_transfer', false,
      p_ticket_id, format('Ticket %s', v_ticket.ticket_no), false, (select auth.uid())
    )
    returning id into v_expense_id;

    update public.maintenance_tickets set expense_id = v_expense_id where id = p_ticket_id;
  end if;

  return p_ticket_id;
end;
$$;
revoke execute on function public.set_ticket_status(bigint, text, text, bigint, date, bigint, bigint, text) from public, anon;
grant execute on function public.set_ticket_status(bigint, text, text, bigint, date, bigint, bigint, text) to authenticated;

-- ---------------------------------------------------------------- storage (AS-04, MT-01, MT-04)
insert into storage.buckets (id, name, public)
values ('assets', 'assets', false), ('maintenance', 'maintenance', false)
on conflict (id) do nothing;

create policy assets_storage_select on storage.objects for select to authenticated
  using (bucket_id = 'assets' and (select private.has_module('assets', 'read')));
create policy assets_storage_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'assets' and ((select private.has_module('assets', 'create')) or (select private.has_module('assets', 'update'))));

create policy maintenance_storage_select on storage.objects for select to authenticated
  using (bucket_id = 'maintenance' and (select private.has_module('maintenance', 'read')));
create policy maintenance_storage_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'maintenance' and ((select private.has_module('maintenance', 'create')) or (select private.has_module('maintenance', 'update'))));
