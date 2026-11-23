-- M8: the three time-based alert rows from PRD §15 (hold expiring, contract unsigned, permit
-- pending) plus the 7:30 AM morning digest (NT-04) — none of these are triggered by a user
-- action, so they can't live inside an RPC the way the event-driven alerts do. pg_cron runs
-- them inside this same database on a schedule, with no Vercel/external account needed.
-- settings.email.digest_time_ist was already seeded as '07:30' back in M1, before this module
-- existed; 07:30 IST is 02:00 UTC (IST has no DST), which is what the cron schedule below uses.
create extension if not exists pg_cron;

-- Each check dedupes against message_log so a job that runs every 15-30 minutes doesn't re-alert
-- for the same booking/contract/permit over and over inside its own alert window.
create or replace function private.run_scheduled_alerts()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row record;
begin
  -- Tentative hold expiring within 12 hours.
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

  -- Contract unsigned, shoot within 24 hours.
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

  -- Permit needed but not received, shoot within 48 hours.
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
end;
$$;
revoke execute on function private.run_scheduled_alerts() from public, anon, authenticated;

-- NT-04 morning digest. Guarded so re-running the same day (or a cron misfire) never sends twice.
create or replace function private.build_morning_digest()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today_shoots int;
  v_next3_shoots int;
  v_invoices_to_approve int;
  v_holds_expiring int;
  v_leads_overdue int;
  v_permits_pending int;
  v_repairs_open int;
  v_body text;
begin
  if exists (
    select 1 from public.message_log
    where category = 'digest.morning' and (created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date
  ) then
    return;
  end if;

  select count(*) into v_today_shoots from public.bookings
    where status in ('confirmed', 'in_progress') and (starts_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date;
  select count(*) into v_next3_shoots from public.bookings
    where status in ('confirmed', 'in_progress')
      and starts_at > now() and starts_at <= now() + interval '3 days';
  select count(*) into v_invoices_to_approve from public.documents where status = 'draft' and doc_type in ('proforma', 'tax_invoice');
  select count(*) into v_holds_expiring from public.bookings where status = 'tentative' and hold_expires_at between now() and now() + interval '24 hours';
  select count(*) into v_leads_overdue from public.leads
    where active and status not in ('converted', 'lost') and next_follow_up_at is not null and next_follow_up_at <= now();
  select count(*) into v_permits_pending from public.permits p join public.bookings b on b.id = p.booking_id
    where p.needed = 'yes' and p.status <> 'received' and b.status not in ('cancelled', 'no_show') and b.starts_at > now();
  select count(*) into v_repairs_open from public.maintenance_tickets where status <> 'closed';

  v_body := format(
    'Today''s shoots: %s. Next 3 days: %s. Invoices to approve: %s. Holds expiring in 24h: %s. Lead follow-ups overdue: %s. Permits pending: %s. Open repairs: %s.',
    v_today_shoots, v_next3_shoots, v_invoices_to_approve, v_holds_expiring, v_leads_overdue, v_permits_pending, v_repairs_open
  );

  perform private.notify_founders('digest.morning', 'Morning digest', v_body, '/home');
end;
$$;
revoke execute on function private.build_morning_digest() from public, anon, authenticated;

select cron.schedule('scheduled-alerts', '*/15 * * * *', $$select private.run_scheduled_alerts();$$);
select cron.schedule('morning-digest', '0 2 * * *', $$select private.build_morning_digest();$$);
