-- M4: Billing documents (PRD §13, BL-01..BL-12). document_series + private.next_doc_number
-- already exist from foundation (D27) — this migration adds the documents table they number
-- and the two entry points: an auto-draft path used right after a booking's status changes
-- (bypasses the invoices.create RLS gate on purpose — drafting isn't the "manual create" the
-- permission matrix means; Studio Manager has invoices.update but not .create, matching "may
-- edit lines" vs "founder approves"), and issue_document, the ONLY place a number is assigned,
-- locked through the existing counter the same way booking numbers are. BL-07's email/PDF send
-- is deliberately deferred — no email provider or PDF engine exists anywhere in this app yet
-- (settings.email.provider is null); Approve freezes+numbers the document, a separate "mark
-- sent" logs that someone delivered it by hand, same tracking-only pattern as the Leads PDF.
-- D15/D26: billing is blocked outright while settings.studio_identity.placeholders is true.

create table public.documents (
  id bigint generated always as identity primary key,
  doc_type text not null check (doc_type in ('proforma', 'receipt_voucher', 'tax_invoice', 'credit_note', 'refund_voucher')),
  status text not null default 'draft' check (status in ('draft', 'issued', 'cancelled')),
  doc_number text,
  fy text,
  booking_id bigint not null references public.bookings (id),
  client_id bigint not null references public.clients (id),
  -- Client display fields frozen at draft time so an issued document's printed content can't
  -- drift if the client record is edited later (BL-03 immutability covers the whole document,
  -- not just the money fields).
  client_snapshot jsonb not null,
  supersedes_document_id bigint references public.documents (id),
  lines jsonb not null,
  taxable_paise bigint not null,
  gst jsonb not null,
  total_paise bigint not null,
  round_off_paise bigint not null default 0,
  line_edits jsonb not null default '[]'::jsonb,
  notes text,
  created_by uuid references public.app_users (id),
  approved_by uuid references public.app_users (id),
  issued_at timestamptz,
  sent_at timestamptz,
  sent_channel text,
  cancelled_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint documents_number_iff_issued check ((status = 'issued') = (doc_number is not null)),
  constraint documents_cancelled_needs_reason check (status <> 'cancelled' or cancelled_reason is not null)
);
create index documents_booking_idx on public.documents (booking_id);
create index documents_type_status_idx on public.documents (doc_type, status);
create unique index documents_doc_number_idx on public.documents (doc_number) where doc_number is not null;

alter table public.documents enable row level security;
alter table public.documents force row level security;

create policy documents_select on public.documents for select to authenticated
  using ((select private.has_module('invoices', 'read')));
-- Manual creates only: credit notes, refund vouchers, and a manual advance-receipt record
-- (BL-05's real trigger is a Payments-module event, which doesn't exist yet — this is the
-- stand-in until it does). The auto-drafted proforma/tax_invoice go through insert_invoice_draft
-- below, which bypasses this policy by design.
create policy documents_insert on public.documents for insert to authenticated
  with check ((select private.has_module('invoices', 'create')));
create policy documents_update on public.documents for update to authenticated
  using ((select private.has_module('invoices', 'update')))
  with check ((select private.has_module('invoices', 'update')));

create trigger documents_audit_trigger
  after insert or update on public.documents
  for each row execute function private.audit_row_change('documents');

-- ---------------------------------------------------------------- insert_invoice_draft
-- Idempotent: returns the existing draft/issued id if this booking already has a non-cancelled
-- document of this type, so calling it again after a re-save never duplicates. Money math
-- happens in TypeScript (the same golden-tested pricing code every other screen uses) — this
-- function only persists the result, which is why it can skip the invoices.create check that
-- gates a human typing up a new document from scratch.
create or replace function public.insert_invoice_draft(
  p_doc_type text,
  p_booking_id bigint,
  p_client_id bigint,
  p_client_snapshot jsonb,
  p_lines jsonb,
  p_taxable_paise bigint,
  p_gst jsonb,
  p_total_paise bigint,
  p_round_off_paise bigint,
  p_notes text
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing bigint;
  v_id bigint;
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

  return v_id;
end;
$$;
revoke execute on function public.insert_invoice_draft(text, bigint, bigint, jsonb, jsonb, bigint, jsonb, bigint, bigint, text) from public, anon;
grant execute on function public.insert_invoice_draft(text, bigint, bigint, jsonb, jsonb, bigint, jsonb, bigint, bigint, text) to authenticated;

-- ---------------------------------------------------------------- issue_document
-- BL-02: the only place a number is assigned, inside the same row-locked counter booking
-- numbers use. BL-07: "founder-only" is read literally as Super Admin, distinct from the
-- broader invoices.update permission Studio Manager/Accounts hold for editing draft lines.
-- D15/D26: refuses outright while studio_identity still has placeholder values.
create or replace function public.issue_document(p_document_id bigint)
returns table (doc_number text, issued_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doc public.documents;
  v_placeholders boolean;
  v_now timestamptz := now();
  v_fy text;
  v_number text;
begin
  if not (select private.is_super_admin()) then
    raise exception 'only a founder (Super Admin) can approve and issue a document' using errcode = '42501';
  end if;

  select (value ->> 'placeholders')::boolean into v_placeholders
    from public.settings where key = 'studio_identity';
  if coalesce(v_placeholders, true) then
    raise exception 'studio identity still has placeholder values — fill in Settings > Studio identity before issuing GST documents';
  end if;

  select * into v_doc from public.documents where id = p_document_id for update;
  if v_doc.id is null then
    raise exception 'document not found';
  end if;
  if v_doc.status <> 'draft' then
    raise exception 'only a draft can be approved and issued';
  end if;

  v_fy := case when extract(month from v_now) >= 4
    then to_char(v_now, 'YY') || '-' || to_char(v_now + interval '1 year', 'YY')
    else to_char(v_now - interval '1 year', 'YY') || '-' || to_char(v_now, 'YY')
  end;

  v_number := private.next_doc_number(v_doc.doc_type, v_fy);

  update public.documents
  set status = 'issued', doc_number = v_number, fy = v_fy,
      approved_by = (select auth.uid()), issued_at = v_now, updated_at = v_now
  where id = p_document_id;

  return query select v_number, v_now;
end;
$$;
revoke execute on function public.issue_document(bigint) from public, anon;
grant execute on function public.issue_document(bigint) to authenticated;
