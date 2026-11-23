-- M8: wires the PRD §15 alert-rule table into the RPCs that already exist for each event, via
-- private.notify_founders. Every body below is the function's existing one (fetched live via
-- pg_get_functiondef before editing, to avoid retyping error) with exactly one `perform
-- private.notify_founders(...)` line added — no other behavior changes. Reordering isn't a
-- concern here since every signature is left byte-for-byte identical.
--
-- Not wired (flagged, not faked): "shoot 30 min over / timer not stopped" needs the Live Shoot
-- timer screen, a separate milestone that was never built, so no timer data ever populates to
-- check against. "Tentative hold expiring 12h", "contract unsigned 24h", "permit not received
-- 48h" are time-based, not event-based — those are in the scheduled-checks migration instead.

create or replace function public.create_booking(
  p_client_id bigint, p_shoot_type text, p_starts_at timestamptz, p_ends_at timestamptz,
  p_call_minutes int, p_set_ids bigint[], p_status text, p_notes text default null,
  p_block_remaining_sets boolean default false, p_green_room boolean default false,
  p_equipment_notes text default null, p_electricity_needed boolean default false,
  p_electricity_notes text default null, p_crew_size int default null, p_people_on_set int default null,
  p_food_on_set boolean default false, p_smoke_haze boolean default false, p_live_animals boolean default false,
  p_alcohol boolean default false
)
returns table (id bigint, booking_no text)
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

  perform private.notify_founders(
    case when p_status = 'confirmed' then 'booking.confirmed' else 'booking.created' end,
    case when p_status = 'confirmed' then format('Booking confirmed: %s', v_booking_no) else format('New booking: %s', v_booking_no) end,
    format('%s shoot on %s', p_shoot_type, to_char(p_starts_at at time zone 'Asia/Kolkata', 'DD Mon, HH12:MI AM')),
    '/bookings/' || v_booking_id
  );

  return query select v_booking_id, v_booking_no;
end;
$$;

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

  if p_status = 'confirmed' then
    perform private.notify_founders('booking.confirmed', format('Booking confirmed: %s', v_booking_no), null, '/bookings/' || p_booking_id);
  elsif p_status = 'cancelled' then
    perform private.notify_founders('booking.cancelled', format('Booking cancelled: %s', v_booking_no), p_cancelled_reason, '/bookings/' || p_booking_id, p_sms := true);
  end if;
end;
$$;

create or replace function public.update_booking_sets(
  p_booking_id bigint, p_starts_at timestamptz, p_ends_at timestamptz, p_call_minutes int, p_set_ids bigint[]
)
returns void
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
  v_booking_no text;
begin
  if not (select private.has_module('bookings', 'update')) then
    raise exception 'not authorized to edit bookings' using errcode = '42501';
  end if;
  select status, starts_at, ends_at, booking_no into v_old from public.bookings where id = p_booking_id;
  v_status := v_old.status;
  v_booking_no := v_old.booking_no;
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

  perform private.notify_founders('booking.edited', format('Booking rescheduled: %s', v_booking_no), null, '/bookings/' || p_booking_id);
end;
$$;

create or replace function public.insert_invoice_draft(
  p_doc_type text, p_booking_id bigint, p_client_id bigint, p_client_snapshot jsonb, p_lines jsonb,
  p_taxable_paise bigint, p_gst jsonb, p_total_paise bigint, p_round_off_paise bigint, p_notes text
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing bigint;
  v_id bigint;
  v_booking_no text;
begin
  if not (select private.has_module('invoices', 'read')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_doc_type not in ('proforma', 'tax_invoice') then
    raise exception 'insert_invoice_draft only drafts proforma or tax_invoice documents';
  end if;

  select id into v_existing from public.documents
    where booking_id = p_booking_id and doc_type = p_doc_type and status <> 'cancelled'
    limit 1;
  if v_existing is not null then
    return v_existing;
  end if;

  insert into public.documents (
    doc_type, booking_id, client_id, client_snapshot, lines,
    taxable_paise, gst, total_paise, round_off_paise, notes, created_by
  ) values (
    p_doc_type, p_booking_id, p_client_id, p_client_snapshot, p_lines,
    p_taxable_paise, p_gst, p_total_paise, p_round_off_paise, p_notes, (select auth.uid())
  )
  returning id into v_id;

  select booking_no into v_booking_no from public.bookings where id = p_booking_id;
  perform private.notify_founders(
    'invoice.draft_waiting',
    format('%s draft ready to approve (%s)', case when p_doc_type = 'proforma' then 'Advance invoice' else 'Final invoice' end, v_booking_no),
    null, '/invoices/' || v_id
  );

  return v_id;
end;
$$;

create or replace function public.record_payment(
  p_document_id bigint, p_amount_paise bigint, p_payment_date date, p_mode text,
  p_tds_paise bigint default 0, p_reference text default null, p_proof_note text default null,
  p_override_cash_limit boolean default false
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doc public.documents;
  v_client_id bigint;
  v_limit bigint;
  v_cash_today bigint;
  v_cash_event bigint;
  v_status text;
  v_id bigint;
  v_booking_no text;
begin
  if not (select private.has_module('payments', 'create')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_payment_date > current_date then
    raise exception 'a payment date in the future is refused';
  end if;
  if p_amount_paise <= 0 then
    raise exception 'amount must be positive';
  end if;

  select * into v_doc from public.documents where id = p_document_id for update;
  if v_doc.id is null then
    raise exception 'document not found';
  end if;
  if v_doc.status <> 'issued' then
    raise exception 'a payment can only be recorded against an issued document';
  end if;
  if v_doc.doc_type not in ('proforma', 'tax_invoice') then
    raise exception 'payments are recorded against an advance or final invoice';
  end if;

  select client_id into v_client_id from public.bookings where id = v_doc.booking_id;

  if p_mode = 'cash' then
    select coalesce((value ->> 'warn_paise')::bigint, 20000000) into v_limit
      from public.settings where key = 'cash_limit';

    select coalesce(sum(pm.amount_paise), 0) into v_cash_today
      from public.payments pm
      join public.bookings b on b.id = pm.booking_id
      where b.client_id = v_client_id and pm.mode = 'cash' and pm.status <> 'reversed' and pm.payment_date = p_payment_date;

    select coalesce(sum(pm.amount_paise), 0) into v_cash_event
      from public.payments pm
      where pm.booking_id = v_doc.booking_id and pm.mode = 'cash' and pm.status <> 'reversed';

    if p_amount_paise >= v_limit or (v_cash_today + p_amount_paise) >= v_limit or (v_cash_event + p_amount_paise) >= v_limit then
      if not (select private.is_super_admin()) then
        raise exception 'cash payments of Rs 2,00,000 or more per client per day or event need a Super Admin override' using errcode = '42501';
      end if;
      if not p_override_cash_limit then
        raise exception 'CASH_LIMIT_CONFIRM_REQUIRED: this would cross the Rs 2,00,000 cash limit for this client — confirm the override to proceed';
      end if;
    end if;
  end if;

  v_status := case when p_mode = 'cheque' then 'received' else 'cleared' end;

  insert into public.payments (
    document_id, booking_id, amount_paise, tds_paise, payment_date, mode, reference, proof_note,
    status, cash_limit_overridden, created_by
  ) values (
    p_document_id, v_doc.booking_id, p_amount_paise, p_tds_paise, p_payment_date, p_mode, p_reference, p_proof_note,
    v_status, (p_mode = 'cash' and p_override_cash_limit), (select auth.uid())
  )
  returning id into v_id;

  if v_status = 'cleared' then
    perform private.recompute_booking_payment_status(v_doc.booking_id);
  end if;

  select booking_no into v_booking_no from public.bookings where id = v_doc.booking_id;
  perform private.notify_founders(
    'payment.recorded', format('Payment recorded: %s (%s)', v_booking_no, p_mode),
    format('₹%s', to_char(p_amount_paise / 100.0, 'FM99,99,99,999.00')), '/invoices/' || p_document_id
  );

  return v_id;
end;
$$;

create or replace function public.set_cheque_status(p_payment_id bigint, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pay public.payments;
  v_booking_no text;
begin
  if not (select private.has_module('payments', 'update')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_status not in ('deposited', 'cleared', 'bounced') then
    raise exception 'unsupported cheque status';
  end if;

  select * into v_pay from public.payments where id = p_payment_id for update;
  if v_pay.id is null then
    raise exception 'payment not found';
  end if;
  if v_pay.mode <> 'cheque' then
    raise exception 'only a cheque payment has a cheque status';
  end if;
  if v_pay.status not in ('received', 'deposited') then
    raise exception 'this cheque is already %, no further status change', v_pay.status;
  end if;

  update public.payments set status = p_status, updated_at = now() where id = p_payment_id;

  if p_status = 'cleared' then
    perform private.recompute_booking_payment_status(v_pay.booking_id);
  end if;

  if p_status = 'bounced' then
    select booking_no into v_booking_no from public.bookings where id = v_pay.booking_id;
    perform private.notify_founders(
      'payment.cheque_bounced', format('Cheque bounced: %s', v_booking_no),
      format('₹%s', to_char(v_pay.amount_paise / 100.0, 'FM99,99,99,999.00')), '/invoices/' || v_pay.document_id, p_sms := true
    );
  end if;
end;
$$;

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

  if p_priority = 'blocks_studio' then
    perform private.notify_founders('maintenance.blocks_studio', format('Repair blocks the studio: %s', v_no), p_title, '/maintenance/' || v_id, p_sms := true);
  end if;

  return v_id;
end;
$$;
