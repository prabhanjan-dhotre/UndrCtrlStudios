-- M4 Timer (PRD §7, TM-01..TM-07). The hard part was already built in M2/M5: pricing_snapshot
-- carries the frozen rate-card overtime rates, and invoices/actions.ts's ensureFinalInvoiceDraft
-- already reads bookings.timer_started_at/timer_ended_at through the golden-tested
-- overtimeCharge() — overtime has only ever been Rs 0 because nothing ever wrote those two
-- columns. This migration is just the missing write path: start/stop/correct the timer, plus the
-- automatic start and the two alerts TM-07 calls for. bookings.status already allows
-- 'in_progress' (foundation.sql) — only set_booking_status's own input allow-list needed it added.

-- PRD §16 schema plan names this table explicitly, separate from the generic audit_log so a
-- Studio Manager's correction history for one booking's timer is queryable on its own.
create table public.booking_time_events (
  id bigint generated always as identity primary key,
  booking_id bigint not null references public.bookings(id),
  event_type text not null check (event_type in ('start', 'stop', 'correction')),
  at timestamptz not null,
  previous_at timestamptz,
  reason text,
  created_by uuid references public.app_users(id),
  created_at timestamptz not null default now()
);
create index booking_time_events_booking_id_idx on public.booking_time_events(booking_id);
alter table public.booking_time_events enable row level security;
alter table public.booking_time_events force row level security;
create policy booking_time_events_select on public.booking_time_events for select to authenticated
  using ((select private.has_module('bookings', 'read')));
-- No insert/update policy: every row is written by the SECURITY DEFINER functions below, which
-- bypass RLS entirely — same pattern as maintenance_ticket_events.

update public.settings set value = value || jsonb_build_object(
  'overrun_alert_minutes', 30, 'forgotten_timer_alert_minutes', 60
) where key = 'overtime';

alter table public.bookings add constraint bookings_timer_order_check
  check (timer_ended_at is null or timer_started_at is null or timer_ended_at >= timer_started_at);

-- set_booking_status's allow-list gets 'in_progress' back; everything else (incl. the comment's
-- original reasoning for excluding payment_completed, which stays reserved for M5) is unchanged.
create or replace function public.set_booking_status(p_booking_id bigint, p_status text, p_cancelled_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current text;
  v_booking_no text;
begin
  if not (select private.has_module('bookings', 'update')) then
    raise exception 'not authorized to edit bookings' using errcode = '42501';
  end if;
  select status, booking_no into v_current, v_booking_no from public.bookings where id = p_booking_id;
  if v_current is null then
    raise exception 'booking not found';
  end if;
  if v_current in ('cancelled', 'payment_completed') then
    raise exception 'a % booking cannot change status', v_current;
  end if;
  if p_status not in ('enquiry', 'tentative', 'confirmed', 'in_progress', 'shoot_completed', 'cancelled') then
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

  if p_status = 'confirmed' then
    perform private.notify_founders('booking.confirmed', format('Booking confirmed: %s', v_booking_no), null, '/bookings/' || p_booking_id);
  elsif p_status = 'cancelled' then
    perform private.notify_founders('booking.cancelled', format('Booking cancelled: %s', v_booking_no), p_cancelled_reason, '/bookings/' || p_booking_id, p_sms := true);
  end if;
end;
$$;

-- TM-01/TM-02: manual Start (Front Desk and above, PRD §6 permissions table) for whenever staff
-- start before the automatic job fires, or need to re-start a shoot the auto job missed.
create or replace function public.record_timer_start(p_booking_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current text;
begin
  if not (select private.has_module('bookings', 'update')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  select status into v_current from public.bookings where id = p_booking_id for update;
  if v_current is null then
    raise exception 'booking not found';
  end if;
  if v_current <> 'confirmed' then
    raise exception 'only a Confirmed booking can start the shoot timer';
  end if;

  update public.bookings set status = 'in_progress', timer_started_at = now(), updated_at = now()
  where id = p_booking_id;

  insert into public.booking_time_events (booking_id, event_type, at, created_by)
    values (p_booking_id, 'start', now(), auth.uid());

  perform private.notify_founders('booking.shoot_started', format('Shoot started: %s', (select booking_no from public.bookings where id = p_booking_id)), null, '/bookings/' || p_booking_id, p_bell := true, p_sms := false);
end;
$$;

-- TM-03: End Shoot. Only flips the timer + status; overtime/extras are computed in the app
-- (ensureFinalInvoiceDraft/updateFinalInvoiceDraft), same boundary as every other invoice figure.
create or replace function public.record_timer_stop(p_booking_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current text;
begin
  if not (select private.has_module('bookings', 'update')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  select status into v_current from public.bookings where id = p_booking_id for update;
  if v_current is null then
    raise exception 'booking not found';
  end if;
  if v_current <> 'in_progress' then
    raise exception 'only a shoot that is In Progress can be ended';
  end if;

  update public.bookings set status = 'shoot_completed', timer_ended_at = now(), updated_at = now()
  where id = p_booking_id;

  insert into public.booking_time_events (booking_id, event_type, at, created_by)
    values (p_booking_id, 'stop', now(), auth.uid());

  perform private.notify_founders('booking.shoot_completed', format('Shoot completed: %s', (select booking_no from public.bookings where id = p_booking_id)), null, '/bookings/' || p_booking_id, p_bell := true, p_sms := false);
end;
$$;

-- Studio Manager/Super Admin only (PRD §6: "may correct times" / "Full"). A correction after an
-- invoice is already issued does not retroactively change that document (BL-03, immutable once
-- numbered) — Accounts fixes an issued document the existing way, with a credit note.
create or replace function public.correct_shoot_time(p_booking_id bigint, p_field text, p_new_time timestamptz, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old timestamptz;
begin
  if not (select private.is_studio_manager_or_above()) then
    raise exception 'only Studio Manager or Super Admin can correct a shoot time' using errcode = '42501';
  end if;
  if p_field not in ('start', 'end') then
    raise exception 'unsupported field';
  end if;
  if p_reason is null or btrim(p_reason) = '' then
    raise exception 'a typed reason is required to correct a shoot time';
  end if;

  if p_field = 'start' then
    select timer_started_at into v_old from public.bookings where id = p_booking_id for update;
    update public.bookings set timer_started_at = p_new_time, updated_at = now() where id = p_booking_id;
  else
    select timer_ended_at into v_old from public.bookings where id = p_booking_id for update;
    update public.bookings set timer_ended_at = p_new_time, updated_at = now() where id = p_booking_id;
  end if;
  if not found then
    raise exception 'booking not found';
  end if;

  insert into public.booking_time_events (booking_id, event_type, at, previous_at, reason, created_by)
    values (p_booking_id, 'correction', p_new_time, v_old, p_reason, auth.uid());

  insert into public.audit_log (user_id, action, entity, entity_id, old_value, new_value)
    values (auth.uid(), 'booking.timer_correction', 'bookings', p_booking_id::text,
      jsonb_build_object('field', p_field, 'at', v_old), jsonb_build_object('field', p_field, 'at', p_new_time, 'reason', p_reason));
end;
$$;

-- TM-01: "starts by itself when the booked slot starts, including the call-time hour" — a
-- scheduler-only function, same no-has_module shape as run_scheduled_alerts(); there is no
-- authenticated user in a cron job, so it writes directly rather than through record_timer_start.
create or replace function private.auto_start_shoots()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row record;
  v_call_start timestamptz;
begin
  for v_row in
    select id, booking_no, starts_at, call_minutes from public.bookings
    where status = 'confirmed'
      and starts_at - make_interval(mins => call_minutes) <= now()
      and starts_at - make_interval(mins => call_minutes) > now() - interval '1 day'
  loop
    v_call_start := v_row.starts_at - make_interval(mins => v_row.call_minutes);
    update public.bookings set status = 'in_progress', timer_started_at = v_call_start, updated_at = now()
      where id = v_row.id;
    insert into public.booking_time_events (booking_id, event_type, at, created_by)
      values (v_row.id, 'start', v_call_start, null);
    insert into public.audit_log (user_id, action, entity, entity_id, new_value)
      values (null, 'booking.timer_auto_start', 'bookings', v_row.id::text, jsonb_build_object('status', 'in_progress'));
    perform private.notify_founders('booking.shoot_started', format('Shoot started: %s', v_row.booking_no), 'Started automatically at call time', '/bookings/' || v_row.id, p_bell := true, p_sms := false);
  end loop;
end;
$$;
revoke execute on function private.auto_start_shoots() from public, anon, authenticated;

-- TM-07: overrun (past the booked end, still running) and forgotten-timer (an hour past booked
-- end) alerts, folded into the same scheduled job and message_log dedup pattern M8 already uses.
create or replace function private.run_scheduled_alerts()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row record;
  v_overrun_mins int;
  v_forgotten_mins int;
begin
  select coalesce((value->>'overrun_alert_minutes')::int, 30), coalesce((value->>'forgotten_timer_alert_minutes')::int, 60)
    into v_overrun_mins, v_forgotten_mins
  from public.settings where key = 'overtime';

  for v_row in
    select b.id, b.booking_no from public.bookings b
    where b.status = 'tentative' and b.hold_expires_at between now() and now() + interval '12 hours'
      and not exists (
        select 1 from public.message_log m
        where m.category = 'booking.hold_expiring' and m.related_link = '/bookings/' || b.id
          and m.created_at > now() - interval '12 hours'
      )
  loop
    perform private.notify_founders(
      'booking.hold_expiring', format('Tentative hold expiring soon: %s', v_row.booking_no),
      'This hold expires within 12 hours — nothing releases automatically.', '/bookings/' || v_row.id, p_sms := true
    );
  end loop;

  for v_row in
    select c.id, b.booking_no from public.contracts c
    join public.bookings b on b.id = c.booking_id
    where c.status not in ('signed', 'waived', 'void')
      and b.status not in ('cancelled', 'no_show')
      and b.starts_at between now() and now() + interval '24 hours'
      and not exists (
        select 1 from public.message_log m
        where m.category = 'contract.unsigned' and m.related_link = '/contracts/' || c.id
          and m.created_at > now() - interval '24 hours'
      )
  loop
    perform private.notify_founders(
      'contract.unsigned', format('Contract unsigned, shooting within 24h: %s', v_row.booking_no),
      null, '/contracts/' || v_row.id
    );
  end loop;

  for v_row in
    select p.id, p.permit_type, b.id as booking_id, b.booking_no from public.permits p
    join public.bookings b on b.id = p.booking_id
    where p.needed = 'yes' and p.status <> 'received'
      and b.status not in ('cancelled', 'no_show')
      and b.starts_at between now() and now() + interval '48 hours'
      and not exists (
        select 1 from public.message_log m
        where m.category = 'permit.pending' and m.related_link = '/bookings/' || b.id || '#permit-' || p.id
          and m.created_at > now() - interval '48 hours'
      )
  loop
    perform private.notify_founders(
      'permit.pending', format('Permit not received, shooting within 48h: %s', v_row.booking_no),
      v_row.permit_type, '/bookings/' || v_row.booking_id || '#permit-' || v_row.id
    );
  end loop;

  for v_row in
    select l.id, l.name, l.assigned_to from public.leads l
    where l.active and l.status not in ('converted', 'lost') and l.assigned_to is not null
      and l.next_follow_up_at <= now()
      and not exists (
        select 1 from public.notifications n
        where n.category = 'lead.followup_due' and n.link = '/leads/' || l.id and n.user_id = l.assigned_to
          and n.created_at > now() - interval '24 hours'
      )
  loop
    perform private.notify_user(v_row.assigned_to, 'lead.followup_due', format('Follow-up due: %s', v_row.name), null, '/leads/' || v_row.id);
  end loop;

  for v_row in
    select b.id, b.booking_no from public.bookings b
    where b.status = 'in_progress' and now() >= b.ends_at + make_interval(mins => v_overrun_mins)
      and now() < b.ends_at + make_interval(mins => v_forgotten_mins)
      and not exists (
        select 1 from public.message_log m
        where m.category = 'shoot.overrun' and m.related_link = '/bookings/' || b.id
          and m.created_at > now() - interval '6 hours'
      )
  loop
    perform private.notify_founders('shoot.overrun', format('Shoot running over: %s', v_row.booking_no), 'Past the booked end time and still running.', '/bookings/' || v_row.id);
  end loop;

  for v_row in
    select b.id, b.booking_no from public.bookings b
    where b.status = 'in_progress' and now() >= b.ends_at + make_interval(mins => v_forgotten_mins)
      and not exists (
        select 1 from public.message_log m
        where m.category = 'shoot.forgotten_timer' and m.related_link = '/bookings/' || b.id
          and m.created_at > now() - interval '6 hours'
      )
  loop
    perform private.notify_founders('shoot.forgotten_timer', format('Timer not stopped: %s', v_row.booking_no), 'An hour past the booked end — press End Shoot, or correct the time if it already finished.', '/bookings/' || v_row.id, p_sms := true);
  end loop;
end;
$$;
revoke execute on function private.run_scheduled_alerts() from public, anon, authenticated;

select cron.schedule('auto-start-shoots', '* * * * *', $$select private.auto_start_shoots();$$);
