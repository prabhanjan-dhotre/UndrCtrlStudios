-- Fix: create_asset/create_maintenance_ticket/set_ticket_status were defined with no parameter
-- defaults at all, so every optional field (location, description, vendor assignment fields,
-- etc.) came back as a REQUIRED argument in the generated TS types — forcing the app layer to
-- pass undefined into a required slot. create or replace can add defaults to existing
-- parameters without touching their names/types/order, so this is safe to apply in place.

create or replace function public.create_asset(
  p_name text, p_category text, p_tracking_mode text default 'individual', p_quantity int default 1,
  p_location text default null, p_purchase_date date default null, p_purchase_value_paise bigint default null,
  p_vendor text default null, p_warranty_end date default null, p_serial_number text default null,
  p_condition text default 'good', p_notes text default null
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

-- create_maintenance_ticket's required params (priority, trigger) were interspersed between
-- optional ones in the original order, which Postgres can't default (once a parameter has a
-- default, every parameter after it must too) — the required ones have to move earlier, which
-- changes the type signature, so the old overload must be dropped explicitly rather than
-- replaced in place (same issue as create_booking's 9-arg overload earlier in this build).
drop function if exists public.create_maintenance_ticket(text, text, bigint, text, text, bigint, bigint[], timestamptz, timestamptz);

create or replace function public.create_maintenance_ticket(
  p_title text, p_priority text, p_trigger text,
  p_description text default null, p_asset_id bigint default null, p_related_booking_id bigint default null,
  p_block_set_ids bigint[] default null, p_block_starts_at timestamptz default null, p_block_ends_at timestamptz default null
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

create or replace function public.set_ticket_status(
  p_ticket_id bigint, p_status text,
  p_note text default null, p_vendor_id bigint default null, p_expected_date date default null,
  p_cost_estimate_paise bigint default null, p_final_cost_paise bigint default null, p_bill_path text default null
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

revoke execute on function public.create_asset(text, text, text, int, text, date, bigint, text, date, text, text, text) from public, anon;
grant execute on function public.create_asset(text, text, text, int, text, date, bigint, text, date, text, text, text) to authenticated;

revoke execute on function public.create_maintenance_ticket(text, text, text, text, bigint, bigint, bigint[], timestamptz, timestamptz) from public, anon;
grant execute on function public.create_maintenance_ticket(text, text, text, text, bigint, bigint, bigint[], timestamptz, timestamptz) to authenticated;

revoke execute on function public.set_ticket_status(bigint, text, text, bigint, date, bigint, bigint, text) from public, anon;
grant execute on function public.set_ticket_status(bigint, text, text, bigint, date, bigint, bigint, text) to authenticated;
