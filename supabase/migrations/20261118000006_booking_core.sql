-- M2: Booking core (BK-01..BK-15, D23). The real no-overlap enforcement is the GiST exclusion
-- on booking_sets (from M0); everything here wraps that in one transaction per booking so a
-- booking row, its set occupancy rows, and its booking number either all succeed or all fail —
-- CLAUDE.md rule 5.
--
-- Judgment calls, flagged for founder review:
--  * D5 says call time "counts toward the minimum slot" — read here as: call_minutes + shoot
--    duration must clear minimum_slot_minutes (not the shoot duration alone).
--  * Booking numbers (BK-YYYY-NNNN) are sequenced by the CREATION year, not the shoot date —
--    unlike invoice series (a legal numbering requirement), this is an internal reference with
--    no such rule, and creation-time sequencing keeps the counter strictly monotonic.

create or replace function private.is_studio_manager_or_above()
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.user_profiles up
    join public.profiles p on p.id = up.profile_id and p.active and p.name in ('Super Admin', 'Studio Manager')
    join public.app_users au on au.id = up.user_id and au.active
    where up.user_id = (select auth.uid())
  );
$$;
revoke execute on function private.is_studio_manager_or_above() from public, anon;
grant execute on function private.is_studio_manager_or_above() to authenticated;

create table public.booking_number_counters (
  year text primary key check (year ~ '^[0-9]{4}$'),
  next_number int not null default 1 check (next_number >= 1)
);

-- ---------------------------------------------------------------- create_booking
create or replace function public.create_booking(
  p_client_id bigint,
  p_shoot_type text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_call_minutes int,
  p_set_ids bigint[],
  p_status text,
  p_notes text default null,
  p_block_remaining_sets boolean default false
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
begin
  if not (select private.has_module('bookings', 'create')) then
    raise exception 'not authorized to create bookings' using errcode = '42501';
  end if;
  if p_status not in ('enquiry', 'tentative', 'confirmed') then
    raise exception 'a booking can only be created as Enquiry, Tentative or Confirmed';
  end if;
  -- BK rule: Front Desk may create up to Tentative only; Confirmed needs Studio Manager+.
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

  insert into public.bookings (booking_no, client_id, status, shoot_type, starts_at, ends_at, call_minutes, notes, created_by, hold_expires_at)
    values (v_booking_no, p_client_id, p_status, p_shoot_type, p_starts_at, p_ends_at, p_call_minutes, p_notes, auth.uid(),
      case when p_status = 'tentative' then now() + make_interval(hours => coalesce(v_hold_hours, 48)) else null end)
    returning bookings.id into v_booking_id;

  foreach v_set_id in array p_set_ids loop
    v_period := tstzrange(p_starts_at - make_interval(mins => p_call_minutes), p_ends_at + make_interval(mins => v_reset_gap), '[)');
    insert into public.booking_sets (booking_id, set_id, kind, period, created_by)
      values (v_booking_id, v_set_id, 'booking', v_period, auth.uid());
  end loop;

  if p_block_remaining_sets then
    v_period := tstzrange(p_starts_at - make_interval(mins => p_call_minutes), p_ends_at + make_interval(mins => v_reset_gap), '[)');
    for v_set_id in select s.id from public.sets s where s.bookable and s.active and not (s.id = any(p_set_ids)) loop
      insert into public.booking_sets (booking_id, set_id, kind, period, reason, created_by)
        values (null, v_set_id, 'founder_block', v_period, 'Blocked: whole studio for ' || v_booking_no, auth.uid());
    end loop;
  end if;

  return query select v_booking_id, v_booking_no;
end;
$$;
revoke execute on function public.create_booking(bigint, text, timestamptz, timestamptz, int, bigint[], text, text, boolean) from public, anon;
grant execute on function public.create_booking(bigint, text, timestamptz, timestamptz, int, bigint[], text, text, boolean) to authenticated;

-- ---------------------------------------------------------------- update_booking_sets (reschedule/edit)
-- Deletes and reinserts this booking's own occupancy rows inside one transaction, so a losing
-- overlap rolls the whole edit back and the booking keeps its original slot — never half-moved.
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
begin
  if not (select private.has_module('bookings', 'update')) then
    raise exception 'not authorized to edit bookings' using errcode = '42501';
  end if;
  select status into v_status from public.bookings where id = p_booking_id;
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
    insert into public.booking_sets (booking_id, set_id, kind, period, created_by)
      values (p_booking_id, v_set_id, 'booking', v_period, auth.uid());
  end loop;

  update public.bookings
  set starts_at = p_starts_at, ends_at = p_ends_at, call_minutes = p_call_minutes, updated_at = now()
  where id = p_booking_id;
end;
$$;
revoke execute on function public.update_booking_sets(bigint, timestamptz, timestamptz, int, bigint[]) from public, anon;
grant execute on function public.update_booking_sets(bigint, timestamptz, timestamptz, int, bigint[]) to authenticated;

-- ---------------------------------------------------------------- status transitions
-- Front Desk can move a booking among enquiry/tentative/shoot_completed; Confirmed and
-- Cancelled are Studio Manager+ only (PRD §6 lifecycle table). in_progress/payment_completed
-- are reserved for the M4 timer and M5 payment automation — not exposed here.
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

  -- Cancelling releases the slot: this booking's own occupancy rows stop blocking others,
  -- but stay on record for history (no hard delete — rule 2).
  if p_status = 'cancelled' then
    update public.booking_sets set blocks = false where booking_id = p_booking_id;
  end if;
end;
$$;
revoke execute on function public.set_booking_status(bigint, text, text) from public, anon;
grant execute on function public.set_booking_status(bigint, text, text) to authenticated;

alter table public.booking_number_counters enable row level security;
alter table public.booking_number_counters force row level security;
-- No policies: only the SECURITY DEFINER function above ever touches this table.
