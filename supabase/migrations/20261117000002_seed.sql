-- Seed: built-in profiles + permission matrix (PRD §4, D22), the seven bookable sets (D23),
-- settings defaults (D1-D21 closed decisions), document series (D27), default permit types (D31).
-- No users are seeded — Super Admins are created through Supabase Auth + app_users by the founders.

-- ---------------------------------------------------------------- profiles
insert into public.profiles (name, built_in) values
  ('Super Admin', true),
  ('Studio Manager', true),
  ('Front Desk', true),
  ('Accounts', true);

-- permission matrix per PRD Section 4 (module-level; field switches below)
with p as (select id, name from public.profiles)
insert into public.profile_permissions (profile_id, module, can_create, can_read, can_update, can_delete)
select p.id, m.module, m.c, m.r, m.u, false
from p
join lateral (
  values
    -- Super Admin: everything
    ('Super Admin','home',true,true,true),('Super Admin','calendar',true,true,true),
    ('Super Admin','bookings',true,true,true),('Super Admin','live_shoot',true,true,true),
    ('Super Admin','leads',true,true,true),('Super Admin','clients',true,true,true),
    ('Super Admin','invoices',true,true,true),('Super Admin','payments',true,true,true),
    ('Super Admin','accounts',true,true,true),('Super Admin','contracts',true,true,true),
    ('Super Admin','permits',true,true,true),('Super Admin','assets',true,true,true),
    ('Super Admin','maintenance',true,true,true),('Super Admin','settings',true,true,true),
    ('Super Admin','users',true,true,true),
    -- Studio Manager
    ('Studio Manager','home',false,true,false),('Studio Manager','calendar',true,true,true),
    ('Studio Manager','bookings',true,true,true),('Studio Manager','live_shoot',true,true,true),
    ('Studio Manager','leads',true,true,true),('Studio Manager','clients',true,true,true),
    ('Studio Manager','invoices',false,true,true),('Studio Manager','payments',true,true,false),
    ('Studio Manager','accounts',false,false,false),('Studio Manager','contracts',true,true,true),
    ('Studio Manager','permits',true,true,true),('Studio Manager','assets',true,true,true),
    ('Studio Manager','maintenance',true,true,true),('Studio Manager','settings',false,true,false),
    ('Studio Manager','users',false,false,false),
    -- Front Desk (bookings only up to Tentative — enforced in booking logic, not the matrix)
    ('Front Desk','home',false,true,false),('Front Desk','calendar',true,true,true),
    ('Front Desk','bookings',true,true,true),('Front Desk','live_shoot',true,true,true),
    ('Front Desk','leads',true,true,true),('Front Desk','clients',true,true,true),
    ('Front Desk','invoices',false,true,false),('Front Desk','payments',true,true,false),
    ('Front Desk','accounts',false,false,false),('Front Desk','contracts',true,true,false),
    ('Front Desk','permits',false,true,true),('Front Desk','assets',false,true,false),
    ('Front Desk','maintenance',true,true,true),('Front Desk','settings',false,false,false),
    ('Front Desk','users',false,false,false),
    -- Accounts
    ('Accounts','home',false,true,false),('Accounts','calendar',false,true,false),
    ('Accounts','bookings',false,true,false),('Accounts','live_shoot',false,true,false),
    ('Accounts','leads',false,true,false),('Accounts','clients',false,true,false),
    ('Accounts','invoices',true,true,true),('Accounts','payments',true,true,true),
    ('Accounts','accounts',true,true,true),('Accounts','contracts',false,true,false),
    ('Accounts','permits',false,true,false),('Accounts','assets',false,true,false),
    ('Accounts','maintenance',false,true,false),('Accounts','settings',false,true,false),
    ('Accounts','users',false,false,false)
) as m(pname, module, c, r, u) on m.pname = p.name;

-- field visibility (D22): Front Desk sees PAN masked and no money KPIs; Accounts sees PAN in full
with p as (select id, name from public.profiles)
insert into public.profile_field_visibility (profile_id, field_key, visibility)
select p.id, v.field_key, v.visibility
from p
join lateral (
  values
    ('Front Desk','clients.pan','masked'),
    ('Front Desk','home.money_kpis','hidden'),
    ('Front Desk','invoices.approve','hidden'),
    ('Front Desk','accounts.module','hidden'),
    ('Studio Manager','clients.pan','masked'),
    ('Studio Manager','invoices.approve','hidden'),  -- grantable per AU-02 by a founder
    ('Studio Manager','accounts.module','hidden'),
    ('Accounts','clients.pan','visible'),
    ('Accounts','invoices.approve','hidden')
) as v(pname, field_key, visibility) on v.pname = p.name;

-- ---------------------------------------------------------------- sets (D23; movable wall books like a set)
insert into public.sets (name, bookable, sort_order) values
  ('Cyclorama Wall', true, 1),
  ('Living Room', true, 2),
  ('Bedroom', true, 3),
  ('Functional Kitchen', true, 4),
  ('Podcast Vertical', true, 5),
  ('Foyer Table', true, 6),
  ('Multiple Backdrop Movable Wall', true, 7);

-- ---------------------------------------------------------------- settings defaults (closed decisions)
insert into public.settings (key, value) values
  ('booking_rules', jsonb_build_object(
      'bookable_window','24h',               -- D2
      'minimum_slot_minutes',120,            -- D1
      'call_minutes_default',60,             -- D5 (billed, counts toward minimum)
      'reset_gap_minutes',60,                -- per set (D23)
      'time_step_minutes',15,
      'tentative_hold_hours',48,
      'advance_percent',50,
      'financial_year_start','04-01')),
  ('overtime', jsonb_build_object(            -- D7
      'grace_minutes',10,
      'block_minutes',30,
      'block_rate_is_half_hourly',true)),
  ('tax', jsonb_build_object(                 -- D6, D20, D21
      'gst_percent',18,
      'sac_code','998387',
      'split_rule','by_client_state',         -- or 'always_studio_state'
      'studio_state_code','27',
      'payment_terms','due_on_receipt',
      'late_fee',null,
      'e_invoicing',false)),
  ('documents', jsonb_build_object(           -- D11, D24, D29
      'flow','proforma_receipt_final',        -- alternative two-invoice flow is a flag (BL-14)
      'show_discount_on_pdf_default',false,
      'storage','supabase',
      'pdf_strategy','json_snapshot_render_on_demand')),
  ('studio_identity', jsonb_build_object(     -- D15/D26: placeholders BLOCK billing
      'legal_name','[STUDIO LEGAL NAME]',
      'gstin','[STUDIO GSTIN]',
      'pan','[STUDIO PAN]',
      'address','[ADDRESS]',
      'state_code','27',
      'bank_account','[ACCOUNT NO.]',
      'ifsc','[IFSC]',
      'signatory','[NAME]',
      'placeholders',true)),
  ('email', jsonb_build_object(               -- D25/D30: provider plugs in later
      'provider',null,
      'from_address',null,
      'oauth_id',null,
      'digest_time_ist','07:30',
      'client_facing_emails',null)),
  ('permit_types', jsonb_build_array(         -- D31: configurable defaults
      'Shooting permission (BMC/police)',
      'Model release forms',
      'Usage rights / music / content licences',
      'Alcohol or props permit',
      'Other')),
  ('cancellation', jsonb_build_object(        -- D10
      'automatic_fee',false,
      'manager_decides_with_reason',true)),
  ('cash_limit', jsonb_build_object(          -- PY-03: Rs 2,00,000 = 20,000,000 paise
      'warn_paise', 20000000,
      'note','Rs 2,00,000 per client per day/event (Income-tax Act); block above without Super Admin override'));

-- ---------------------------------------------------------------- document series (D27)
-- Starts-at stays editable in Configuration until first_issued; UCS continues the paper series.
insert into public.document_series (doc_type, fy, prefix, next_number) values
  ('proforma', '26-27', 'PF', 1),
  ('receipt_voucher', '26-27', 'RV', 1),
  ('tax_invoice', '26-27', 'UCS', 4),   -- paper series ended at UCS003
  ('credit_note', '26-27', 'CN', 1),
  ('refund_voucher', '26-27', 'RF', 1);
