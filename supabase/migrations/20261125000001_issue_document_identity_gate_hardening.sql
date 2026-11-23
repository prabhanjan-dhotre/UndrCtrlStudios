-- M9 acceptance finding: issue_document's D15/D26 gate trusted the stored
-- settings.studio_identity->>'placeholders' boolean. That flag is computed
-- correctly by the app (src/app/settings/actions.ts, saveStudioIdentity) and
-- was seeded correctly (true, with every sub-field a literal placeholder),
-- but a later direct SQL write to the settings row (bypassing the app —
-- updated_by is null) left placeholders=false while pan/ifsc/address/
-- signatory/bank_account are still literal "[...]" placeholder strings,
-- silently disabling the gate. Harden the gate to recompute placeholder-ness
-- from the live sub-field values on every call, so it can no longer drift
-- out of sync with a hand-edited flag.
create or replace function public.issue_document(p_document_id bigint)
returns table(doc_number text, issued_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doc public.documents;
  v_identity jsonb;
  v_now timestamptz := now();
  v_fy text;
  v_number text;
begin
  if not (select private.is_super_admin()) then
    raise exception 'only a founder (Super Admin) can approve and issue a document' using errcode = '42501';
  end if;

  select value into v_identity from public.settings where key = 'studio_identity';
  if v_identity is null or exists (
    select 1 from jsonb_each_text(v_identity) as kv(field, val)
    where kv.field in ('legal_name', 'gstin', 'pan', 'address', 'bank_account', 'ifsc', 'signatory')
      and (val is null or val = '' or val like '[%')
  ) then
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

-- Data correction: the live studio_identity row's placeholders flag was
-- false despite 5 of 7 checked fields still holding literal placeholders.
-- Recompute it with the exact same rule the app uses, so the Settings UI
-- banner and this gate agree with reality until founders enter real values.
update public.settings
set value = value || jsonb_build_object(
  'placeholders',
  exists (
    select 1 from jsonb_each_text(value) as kv(field, val)
    where kv.field in ('legal_name', 'gstin', 'pan', 'address', 'bank_account', 'ifsc', 'signatory')
      and (val is null or val = '' or val like '[%')
  )
)
where key = 'studio_identity';
