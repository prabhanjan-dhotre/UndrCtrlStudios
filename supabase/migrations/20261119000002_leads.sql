-- M3: Leads and query management (PRD §8, LD-01..LD-10). A lead is a person/company showing
-- interest, possibly with no dates yet (LD-10: no automatic messaging — the app only reminds
-- staff to follow up personally). Converting (LD-06) creates the client if new and an Enquiry
-- booking with details copied, via the SAME create_booking RPC used everywhere else — this
-- keeps the one availability-sensitive step atomic; the lead-linking bookkeeping after it is
-- not (a partial failure there just leaves a valid booking+client not yet marked Converted,
-- which is recoverable, unlike a partial availability write).

create table public.leads (
  id bigint generated always as identity primary key,
  name text not null,
  company text,
  phone text,
  email text,
  source text not null,              -- free text; founders add sources in Settings (not a fixed enum)
  referrer_name text,                -- for Referral source
  instagram_handle text,
  shoot_type_interest text,          -- what they want (rough shoot type, not the booking's own check)
  rough_dates text,                  -- free text: "Nov", "ASAP", "flexible"
  lead_notes text,
  assigned_to uuid references public.app_users (id),
  status text not null default 'new' check (status in ('new', 'contacted', 'pdf_sent', 'converted', 'lost')),
  next_follow_up_at timestamptz,
  follow_up_note text,
  lost_reason text,
  studio_pdf_sent_at timestamptz,
  studio_pdf_sent_channel text,      -- e.g. 'instagram', 'email', 'whatsapp'
  converted_client_id bigint references public.clients (id),
  converted_booking_id bigint references public.bookings (id),
  active boolean not null default true,
  created_by uuid references public.app_users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint leads_lost_needs_reason check (status <> 'lost' or lost_reason is not null)
);
create index leads_status_idx on public.leads (status);
create index leads_follow_up_idx on public.leads (next_follow_up_at) where status not in ('converted', 'lost');
create index leads_phone_idx on public.leads (phone) where phone is not null;

-- Timeline (LD-04): every call, message, note and status change, who logged it and when.
create table public.lead_activities (
  id bigint generated always as identity primary key,
  lead_id bigint not null references public.leads (id),
  kind text not null check (kind in ('call', 'message', 'note', 'status_change', 'pdf_sent')),
  body text,
  created_by uuid references public.app_users (id),
  created_at timestamptz not null default now()
);
create index lead_activities_lead_idx on public.lead_activities (lead_id, created_at desc);

alter table public.leads enable row level security;
alter table public.leads force row level security;
alter table public.lead_activities enable row level security;
alter table public.lead_activities force row level security;

create policy leads_select on public.leads for select to authenticated
  using ((select private.has_module('leads', 'read')));
create policy leads_insert on public.leads for insert to authenticated
  with check ((select private.has_module('leads', 'create')));
create policy leads_update on public.leads for update to authenticated
  using ((select private.has_module('leads', 'update')))
  with check ((select private.has_module('leads', 'update')));

create policy lead_activities_select on public.lead_activities for select to authenticated
  using ((select private.has_module('leads', 'read')));
create policy lead_activities_insert on public.lead_activities for insert to authenticated
  with check ((select private.has_module('leads', 'update')));

-- Every create/update logged (reuses the same generic trigger already used for add_ons /
-- discount_templates).
create trigger leads_audit_trigger
  after insert or update on public.leads
  for each row execute function private.audit_row_change('leads');

-- Sources and lost reasons: founders can extend both in Settings (not a DB enum).
insert into public.settings (key, value) values
  ('lead_sources', '["Instagram DM", "Phone", "Referral", "Walk-in", "Email"]'::jsonb),
  ('lost_reasons', '["Price", "Dates not available", "Chose another studio", "No response", "Not a fit", "Other"]'::jsonb)
on conflict (key) do nothing;
