-- M5: Payments and Accounts (PRD §14, PY-01..PY-05, AC-01..AC-06). No payment gateway, no
-- double-entry bookkeeping — staff key in what actually happened and the app turns it into
-- outstanding balances and a monthly P&L, exactly as the founders asked for.
--
-- payments has NO insert/update RLS policy at all, unlike every other table in this app — every
-- write goes through record_payment/set_cheque_status/reverse_payment below. That's a deliberate
-- departure from the documents-table pattern (which still allows a direct RLS insert for manual
-- credit notes): PY-03's cash limit is an Income-tax Act compliance block, not a UX nicety, and
-- a direct REST insert would skip it entirely. Nothing legitimate needs to bypass the functions.
--
-- set_booking_status (booking_core migration) explicitly refuses 'payment_completed' as an
-- argument and treats it as terminal once reached — so the booking<->payment_completed flip
-- lives ENTIRELY in private.recompute_booking_payment_status below, via a direct UPDATE, the
-- same way create_booking writes booking_sets directly rather than calling another RPC.

create table public.payments (
  id bigint generated always as identity primary key,
  document_id bigint not null references public.documents (id),
  booking_id bigint not null references public.bookings (id),
  amount_paise bigint not null check (amount_paise > 0),
  tds_paise bigint not null default 0 check (tds_paise >= 0),
  payment_date date not null,
  mode text not null check (mode in ('cash', 'upi', 'bank_transfer', 'card', 'cheque')),
  reference text,
  proof_note text,
  status text not null default 'cleared' check (status in ('received', 'deposited', 'cleared', 'bounced', 'reversed')),
  cash_limit_overridden boolean not null default false,
  reversed_reason text,
  reversed_by uuid references public.app_users (id),
  reversed_at timestamptz,
  created_by uuid references public.app_users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payments_non_cheque_status check (mode = 'cheque' or status in ('cleared', 'reversed')),
  constraint payments_reversed_needs_reason check (status <> 'reversed' or (reversed_reason is not null and reversed_by is not null))
);
create index payments_document_idx on public.payments (document_id);
create index payments_booking_idx on public.payments (booking_id);
-- Backs the cash-limit per-client-per-day check: join through documents/bookings since client_id
-- isn't denormalized onto payments itself.
create index payments_cash_mode_date_idx on public.payments (mode, payment_date) where mode = 'cash';

alter table public.payments enable row level security;
alter table public.payments force row level security;

create policy payments_select on public.payments for select to authenticated
  using ((select private.has_module('payments', 'read')));

create trigger payments_audit_trigger
  after insert or update on public.payments
  for each row execute function private.audit_row_change('payments');

-- ---------------------------------------------------------------- expenses (AC-01, AC-02)
create table public.expenses (
  id bigint generated always as identity primary key,
  expense_date date not null,
  category text not null,
  payee text not null,
  amount_paise bigint not null check (amount_paise > 0),
  gst_paise bigint not null default 0 check (gst_paise >= 0),
  payment_mode text not null check (payment_mode in ('cash', 'upi', 'bank_transfer', 'card', 'cheque')),
  paid_by uuid references public.app_users (id),
  is_capital boolean not null default false,
  -- Reserved for AC-06 (maintenance-closure auto-expense) — no FK yet, the Maintenance module
  -- (and its tickets table) is a separate, not-yet-built milestone.
  maintenance_ticket_id bigint,
  bill_note text,
  confirmed boolean not null default false,
  confirmed_by uuid references public.app_users (id),
  confirmed_at timestamptz,
  active boolean not null default true,
  created_by uuid references public.app_users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index expenses_date_idx on public.expenses (expense_date);
create index expenses_category_idx on public.expenses (category);

alter table public.expenses enable row level security;
alter table public.expenses force row level security;

create policy expenses_select on public.expenses for select to authenticated
  using ((select private.has_module('accounts', 'read')));
create policy expenses_insert on public.expenses for insert to authenticated
  with check ((select private.has_module('accounts', 'create')));
create policy expenses_update on public.expenses for update to authenticated
  using ((select private.has_module('accounts', 'update')))
  with check ((select private.has_module('accounts', 'update')));

create trigger expenses_audit_trigger
  after insert or update on public.expenses
  for each row execute function private.audit_row_change('expenses');

insert into public.settings (key, value) values
  ('expense_categories', '["Electricity", "Water", "Internet and phone", "Repairs and maintenance",
    "Housekeeping", "Consumables", "Props and backdrops", "Marketing and ads",
    "Software and subscriptions", "Professional fees", "Insurance", "Bank charges", "Travel",
    "Rent", "Payroll total", "Miscellaneous"]'::jsonb)
on conflict (key) do nothing;

-- ---------------------------------------------------------------- payment status -> booking status
-- PY-05. Only ever flips between 'shoot_completed' and 'payment_completed' on the SAME booking;
-- never touches any other status so it can't interfere with cancellation or the earlier stages.
create or replace function private.recompute_booking_payment_status(p_booking_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice_id bigint;
  v_invoice_total bigint;
  v_settled bigint;
  v_current text;
begin
  select id, total_paise into v_invoice_id, v_invoice_total
    from public.documents
    where booking_id = p_booking_id and doc_type = 'tax_invoice' and status = 'issued'
    order by issued_at desc limit 1;
  if v_invoice_id is null then
    return;
  end if;

  select coalesce(sum(amount_paise + tds_paise), 0) into v_settled
    from public.payments where document_id = v_invoice_id and status = 'cleared';

  select status into v_current from public.bookings where id = p_booking_id;

  if v_settled >= v_invoice_total and v_current = 'shoot_completed' then
    update public.bookings set status = 'payment_completed', updated_at = now() where id = p_booking_id;
  elsif v_settled < v_invoice_total and v_current = 'payment_completed' then
    update public.bookings set status = 'shoot_completed', updated_at = now() where id = p_booking_id;
  end if;
end;
$$;

-- ---------------------------------------------------------------- record_payment (PY-01, PY-03)
create or replace function public.record_payment(
  p_document_id bigint,
  p_amount_paise bigint,
  p_payment_date date,
  p_mode text,
  p_tds_paise bigint default 0,
  p_reference text default null,
  p_proof_note text default null,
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

  return v_id;
end;
$$;
revoke execute on function public.record_payment(bigint, bigint, date, text, bigint, text, text, boolean) from public, anon;
grant execute on function public.record_payment(bigint, bigint, date, text, bigint, text, text, boolean) to authenticated;

-- ---------------------------------------------------------------- set_cheque_status (PY-04)
create or replace function public.set_cheque_status(p_payment_id bigint, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pay public.payments;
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
end;
$$;
revoke execute on function public.set_cheque_status(bigint, text) from public, anon;
grant execute on function public.set_cheque_status(bigint, text) to authenticated;

-- ---------------------------------------------------------------- reverse_payment (PY-02)
create or replace function public.reverse_payment(p_payment_id bigint, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pay public.payments;
begin
  if not (select private.has_module('payments', 'update')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_reason is null or btrim(p_reason) = '' then
    raise exception 'a typed reason is required to reverse a payment';
  end if;

  select * into v_pay from public.payments where id = p_payment_id for update;
  if v_pay.id is null then
    raise exception 'payment not found';
  end if;
  if v_pay.status = 'reversed' then
    raise exception 'this payment is already reversed';
  end if;

  update public.payments
  set status = 'reversed', reversed_reason = p_reason, reversed_by = (select auth.uid()), reversed_at = now(), updated_at = now()
  where id = p_payment_id;

  if v_pay.status = 'cleared' then
    perform private.recompute_booking_payment_status(v_pay.booking_id);
  end if;
end;
$$;
revoke execute on function public.reverse_payment(bigint, text) from public, anon;
grant execute on function public.reverse_payment(bigint, text) to authenticated;
