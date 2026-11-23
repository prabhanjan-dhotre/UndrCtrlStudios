-- M1: Add-on catalogue (D8, ST-01) and discount templates (D9, ST-01). Per the closed
-- decisions, add-ons seed with real NAMES but no real rates (D8: "at actuals by default,
-- founders still need to enter the real current rates"), and discount templates seed EMPTY
-- (D9: "templates left blank; founders fill in templates in Settings when ready") — the
-- prototype's illustrative numbers (10%, 5%, Rs 2,500…) are mockup data, not founder-confirmed
-- figures, and are deliberately NOT imported here.

create table public.add_ons (
  id bigint generated always as identity primary key,
  name text not null,
  unit text not null check (unit in ('per_person', 'per_hour', 'per_item', 'flat')),
  rate_paise bigint not null default 0 check (rate_paise >= 0),
  at_actuals boolean not null default true,
  active boolean not null default true,
  sort_order int not null default 0,
  created_by uuid references public.app_users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.discount_templates (
  id bigint generated always as identity primary key,
  name text not null,
  percent numeric(5, 2) not null check (percent > 0 and percent <= 100),
  threshold text not null,
  active boolean not null default true,
  sort_order int not null default 0,
  created_by uuid references public.app_users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.add_ons enable row level security;
alter table public.add_ons force row level security;
alter table public.discount_templates enable row level security;
alter table public.discount_templates force row level security;

-- Same visibility pattern as the Rate Card: everyone signed in reads (front-desk-and-below
-- get read-only views per the PRD convention), only Super Admin writes (ST-01).
create policy add_ons_read on public.add_ons for select to authenticated using (true);
create policy add_ons_admin_write on public.add_ons for all to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));
create policy discount_templates_read on public.discount_templates for select to authenticated using (true);
create policy discount_templates_admin_write on public.discount_templates for all to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));

-- Every change logged with old/new (ST-04) — same trigger pattern as `settings`.
create or replace function private.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entity text := tg_argv[0];
begin
  if tg_op = 'UPDATE' then
    insert into public.audit_log (user_id, action, entity, entity_id, old_value, new_value)
    values ((select auth.uid()), v_entity || '.update', v_entity, new.id::text, to_jsonb(old), to_jsonb(new));
    return new;
  elsif tg_op = 'INSERT' then
    insert into public.audit_log (user_id, action, entity, entity_id, new_value)
    values ((select auth.uid()), v_entity || '.create', v_entity, new.id::text, to_jsonb(new));
    return new;
  end if;
  return null;
end;
$$;

create trigger add_ons_audit_trigger
  after insert or update on public.add_ons
  for each row execute function private.audit_row_change('add_ons');
create trigger discount_templates_audit_trigger
  after insert or update on public.discount_templates
  for each row execute function private.audit_row_change('discount_templates');

-- Seed: real names/units per PRD §5 (Add-on catalogue), no real rates yet (D8).
insert into public.add_ons (name, unit, rate_paise, at_actuals, sort_order) values
  ('Extra crew', 'per_person', 0, true, 1),
  ('Additional electricity load', 'flat', 0, true, 2),
  ('Extra backdrop', 'per_item', 0, true, 3),
  ('Props', 'per_item', 0, true, 4);

-- Discount templates intentionally seed empty (D9) — founders add their own via Settings.
