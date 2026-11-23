-- M2 finish: the shoot-brief fields from PRD §6's "one page, five sections" (§3 Shoot brief),
-- a correctness fix (Enquiry must NOT block the calendar — PRD §6 lifecycle table says
-- "Blocks the calendar? No" for Enquiry, but every booking_sets row created so far defaults
-- blocks=true regardless of status), and audit logging for every booking change (BK-11, which
-- the three RPCs never actually did).

alter table public.bookings
  add column green_room boolean not null default false,
  add column equipment_notes text,
  add column electricity_needed boolean not null default false,
  add column electricity_notes text,
  add column crew_size int,
  add column people_on_set int,
  add column food_on_set boolean not null default false,
  add column smoke_haze boolean not null default false,
  add column live_animals boolean not null default false,
  add column alcohol boolean not null default false;

-- ---------------------------------------------------------------- create_booking (v2)
-- Adds: shoot-brief params, blocks=false for Enquiry (PRD §6 lifecycle), BK-11 audit log.
create or replace function public.create_booking(
  p_client_id bigint,
  p_shoot_type text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_call_minutes int,
  p_set_ids bigint[],
  p_status text,
  p_notes text default null,
  p_block_remaining_sets boolean default false,
  p_green_room boolean default false,
  p_equipment_notes text default null,
  p_electricity_needed boolean default false,
  p_electricity_notes text default null,
  p_crew_size int default null,
  p_people_on_set int default null,
  p_food_on_set boolean default false,
  p_smoke_haze boolean default false,
  p_live_animals boolean default false,
  p_alcohol boolean default false
) returns table (id bigint, booking_no text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking_id bigint;
  v_booking_no text;
  v_reset_gap int;
  v_min_slot int;
  v_hold_hours int;
  v_set_id bigint;
  v_period tstzrange;
  v_year text;
  v_next int;
  v_blocks boolean;
begin
  if not (select private.has_module('bookings', 'create')) then
    raise exception 'not authorized to create bookings' using errcode = '42501';
  end if;
  if p_status not in ('enquiry', 'tentative', 'confirmed') then
    raise exception 'a booking can only be created as Enquiry, Tentative or Confirmed';
  end if;
  if p_status = 'confirmed' and not (select private.is_studio_manager_or_above()) then
    raise exception 'only Studio Manager or Super Admin can create a Confirmed booking' using errcode = '42501';
  end if;
  if p_block_remaining_sets and not (select private.is_studio_manager_or_above()) then
    raise exception 'only Studio Manager or Super Admin can block the remaining sets' using errcode = '42501';
  end if;
  if p_ends_at <= p_starts_at then
    raise exception 'end must be after start';
  end if;
  if p_set_ids is null or array_length(p_set_ids, 1) is null then
    raise exception 'pick at least one set';
  end if;

  select (value->>'minimum_slot_minutes')::int, (value->>'reset_gap_minutes')::int, (value->>'tentative_hold_hours')::int
    into v_min_slot, v_reset_gap, v_hold_hours
  from public.settings where key = 'booking_rules';

  if p_call_minutes + extract(epoch from (p_ends_at - p_starts_at)) / 60 < v_min_slot then
    raise exception 'call time plus shoot duration is below the % minute minimum slot', v_min_slot;
  end if;

  v_year := to_char(now() at time zone 'Asia/Kolkata', 'YYYY');
  insert into public.booking_number_counters (year) values (v_year) on conflict (year) do nothing;
  update public.booking_number_counters set next_number = next_number + 1
    where year = v_year
    returning next_number - 1 into v_next;
  v_booking_no := 'BK-' || v_year || '-' || lpad(v_next::text, 4, '0');

  -- PRD §6 lifecycle: Enquiry does not block the calendar; everything else does.
  v_blocks := p_status <> 'enquiry';

  insert into public.bookings (
      booking_no, client_id, status, shoot_type, starts_at, ends_at, call_minutes, notes, created_by, hold_expires_at,
      green_room, equipment_notes, electricity_needed, electricity_notes, crew_size, people_on_set,
      food_on_set, smoke_haze, live_animals, alcohol)
    values (
      v_booking_no, p_client_id, p_status, p_shoot_type, p_starts_at, p_ends_at, p_call_minutes, p_notes, auth.uid(),
      case when p_status = 'tentative' then now() + make_interval(hours => coalesce(v_hold_hours, 48)) else null end,
      p_green_room, p_equipment_notes, p_electricity_needed, p_electricity_notes, p_crew_size, p_people_on_set,
      p_food_on_set, p_smoke_haze, p_live_animals, p_alcohol)
    returning bookings.id into v_booking_id;

  foreach v_set_id in array p_set_ids loop
    v_period := tstzrange(p_starts_at - make_interval(mins => p_call_minutes), p_ends_at + make_interval(mins => v_reset_gap), '[)');
    insert into public.booking_sets (booking_id, set_id, kind, period, blocks, created_by)
      values (v_booking_id, v_set_id, 'booking', v_period, v_blocks, auth.uid());
  end loop;

  if p_block_remaining_sets then
    v_period := tstzrange(p_starts_at - make_interval(mins => p_call_minutes), p_ends_at + make_interval(mins => v_reset_gap), '[)');
    for v_set_id in select s.id from public.sets s where s.bookable and s.active and not (s.id = any(p_set_ids)) loop
      insert into public.booking_sets (booking_id, set_id, kind, period, reason, created_by)
        values (null, v_set_id, 'founder_block', v_period, 'Blocked: whole studio for ' || v_booking_no, auth.uid());
    end loop;
  end if;

  insert into public.audit_log (user_id, action, entity, entity_id, new_value)
    values (auth.uid(), 'booking.create', 'bookings', v_booking_id::text,
      jsonb_build_object('booking_no', v_booking_no, 'status', p_status, 'starts_at', p_starts_at, 'ends_at', p_ends_at, 'set_ids', p_set_ids));

  return query select v_booking_id, v_booking_no;
end;
$$;
revoke execute on function public.create_booking(bigint, text, timestamptz, timestamptz, int, bigint[], text, text, boolean, boolean, text, boolean, text, int, int, boolean, boolean, boolean, boolean) from public, anon;
grant execute on function public.create_booking(bigint, text, timestamptz, timestamptz, int, bigint[], text, text, boolean, boolean, text, boolean, text, int, int, boolean, boolean, boolean, boolean) to authenticated;

-- old 9-arg signature is superseded; drop it so PostgREST doesn't see two overloads with the
-- same leading arguments and refuse to pick one.
drop function if exists public.create_booking(bigint, text, timestamptz, timestamptz, int, bigint[], text, text, boolean);

-- ---------------------------------------------------------------- update_booking_sets (v2): audit log
create or replace function public.update_booking_sets(
  p_booking_id bigint,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_call_minutes int,
  p_set_ids bigint[]
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reset_gap int;
  v_min_slot int;
  v_set_id bigint;
  v_period tstzrange;
  v_status text;
  v_old record;
begin
  if not (select private.has_module('bookings', 'update')) then
    raise exception 'not authorized to edit bookings' using errcode = '42501';
  end if;
  select status, starts_at, ends_at into v_old from public.bookings where id = p_booking_id;
  v_status := v_old.status;
  if v_status is null then
    raise exception 'booking not found';
  end if;
  if v_status in ('cancelled', 'payment_completed') then
    raise exception 'a % booking cannot be rescheduled', v_status;
  end if;
  if p_ends_at <= p_starts_at then
    raise exception 'end must be after start';
  end if;
  if p_set_ids is null or array_length(p_set_ids, 1) is null then
    raise exception 'pick at least one set';
  end if;

  select (value->>'minimum_slot_minutes')::int, (value->>'reset_gap_minutes')::int
    into v_min_slot, v_reset_gap
  from public.settings where key = 'booking_rules';

  if p_call_minutes + extract(epoch from (p_ends_at - p_starts_at)) / 60 < v_min_slot then
    raise exception 'call time plus shoot duration is below the % minute minimum slot', v_min_slot;
  end if;

  delete from public.booking_sets where booking_id = p_booking_id;

  foreach v_set_id in array p_set_ids loop
    v_period := tstzrange(p_starts_at - make_interval(mins => p_call_minutes), p_ends_at + make_interval(mins => v_reset_gap), '[)');
    insert into public.booking_sets (booking_id, set_id, kind, period, blocks, created_by)
      values (p_booking_id, v_set_id, 'booking', v_period, v_status <> 'enquiry', auth.uid());
  end loop;

  update public.bookings
  set starts_at = p_starts_at, ends_at = p_ends_at, call_minutes = p_call_minutes, updated_at = now()
  where id = p_booking_id;

  insert into public.audit_log (user_id, action, entity, entity_id, old_value, new_value)
    values (auth.uid(), 'booking.reschedule', 'bookings', p_booking_id::text,
      jsonb_build_object('starts_at', v_old.starts_at, 'ends_at', v_old.ends_at),
      jsonb_build_object('starts_at', p_starts_at, 'ends_at', p_ends_at, 'set_ids', p_set_ids));
end;
$$;

-- ---------------------------------------------------------------- set_booking_status (v2)
-- Promoting an Enquiry to Tentative/Confirmed flips blocks=false -> true, re-checking
-- availability at that moment (someone else may have taken the slot while it was only an
-- Enquiry) — the exclusion constraint fires naturally on that UPDATE if so.
create or replace function public.set_booking_status(
  p_booking_id bigint,
  p_status text,
  p_cancelled_reason text default null
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current text;
begin
  if not (select private.has_module('bookings', 'update')) then
    raise exception 'not authorized to edit bookings' using errcode = '42501';
  end if;
  select status into v_current from public.bookings where id = p_booking_id;
  if v_current is null then
    raise exception 'booking not found';
  end if;
  if v_current in ('cancelled', 'payment_completed') then
    raise exception 'a % booking cannot change status', v_current;
  end if;
  if p_status not in ('enquiry', 'tentative', 'confirmed', 'shoot_completed', 'cancelled') then
    raise exception 'unsupported status transition';
  end if;
  if p_status in ('confirmed', 'cancelled') and not (select private.is_studio_manager_or_above()) then
    raise exception 'only Studio Manager or Super Admin can set this status' using errcode = '42501';
  end if;
  if p_status = 'cancelled' and (p_cancelled_reason is null or btrim(p_cancelled_reason) = '') then
    raise exception 'a typed reason is required to cancel a booking';
  end if;

  update public.bookings
  set status = p_status,
      hold_expires_at = case when p_status = 'tentative' then hold_expires_at else null end,
      cancelled_reason = case when p_status = 'cancelled' then p_cancelled_reason else cancelled_reason end,
      updated_at = now()
  where id = p_booking_id;

  if p_status = 'cancelled' then
    update public.booking_sets set blocks = false where booking_id = p_booking_id;
  elsif v_current = 'enquiry' and p_status in ('tentative', 'confirmed') then
    update public.booking_sets set blocks = true where booking_id = p_booking_id and kind = 'booking';
  end if;

  insert into public.audit_log (user_id, action, entity, entity_id, old_value, new_value)
    values (auth.uid(), 'booking.status_change', 'bookings', p_booking_id::text,
      jsonb_build_object('status', v_current),
      jsonb_build_object('status', p_status) || case when p_cancelled_reason is not null then jsonb_build_object('reason', p_cancelled_reason) else '{}'::jsonb end);
end;
$$;
