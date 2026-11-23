-- PRD §15: "Lead follow-ups due appear to the assigned staff member in the bell" — the Home
-- page banner (M3) already shows this to the viewer themselves; this adds the actual bell row
-- for the ASSIGNED staff member specifically, via the same scheduled job as the other
-- time-based checks. Dedup is against notifications directly (notify_user never touches
-- message_log — this one's bell-only, no email/SMS, matching the PRD row's intent).
create or replace function private.run_scheduled_alerts()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row record;
begin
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
end;
$$;
revoke execute on function private.run_scheduled_alerts() from public, anon, authenticated;
