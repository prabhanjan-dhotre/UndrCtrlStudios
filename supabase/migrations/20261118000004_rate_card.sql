-- M1: Rate Card (ST-01, ST-02) — versioned by effective date; a booking will later store a
-- snapshot of the rates it was quoted (bookings.pricing_snapshot, already on the bookings
-- table) so a later rate change never alters an existing booking. Real figures come from the
-- founders' agreed prototype (screens/prototype/data.js rateCard), not the PRD's illustrative
-- example in §13 (which golden.test.ts exercises as formula inputs, unrelated to these rupees).

create table public.rate_cards (
  id bigint generated always as identity primary key,
  title text not null default 'Rate Card',
  effective_from date not null,
  -- Overtime is a flat hourly rate per shoot-type track; a booking bills it in half-hour
  -- blocks at half this rate (D7) — the block math lives in src/lib/pricing.ts, not here.
  overtime_rate_stills_paise bigint not null check (overtime_rate_stills_paise >= 0),
  overtime_rate_video_paise bigint not null check (overtime_rate_video_paise >= 0),
  notes jsonb not null default '[]'::jsonb,
  created_by uuid references public.app_users (id),
  created_at timestamptz not null default now()
);
create unique index rate_cards_effective_from_idx on public.rate_cards (effective_from);

create table public.rate_card_tiers (
  id bigint generated always as identity primary key,
  rate_card_id bigint not null references public.rate_cards (id),
  hours int not null check (hours > 0),
  rate_stills_paise bigint not null check (rate_stills_paise >= 0),
  rate_video_paise bigint not null check (rate_video_paise >= 0),
  sort_order int not null default 0,
  unique (rate_card_id, hours)
);
create index rate_card_tiers_card_idx on public.rate_card_tiers (rate_card_id);

alter table public.rate_cards enable row level security;
alter table public.rate_cards force row level security;
alter table public.rate_card_tiers enable row level security;
alter table public.rate_card_tiers force row level security;

-- Everyone signed in can see current rates (front-desk-and-below get read-only views);
-- only Super Admin writes (ST-01).
create policy rate_cards_read on public.rate_cards for select to authenticated using (true);
create policy rate_cards_admin_write on public.rate_cards for all to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));
create policy rate_card_tiers_read on public.rate_card_tiers for select to authenticated using (true);
create policy rate_card_tiers_admin_write on public.rate_card_tiers for all to authenticated
  using ((select private.is_super_admin())) with check ((select private.is_super_admin()));

-- Seed: the founders' real, agreed rates (prototype data.js), effective 1 Apr 2026.
-- Overtime: Rs 3,500/hr stills, Rs 4,000/hr video — i.e. Rs 1,750 / Rs 2,000 per 30-min block.
insert into public.rate_cards (title, effective_from, overtime_rate_stills_paise, overtime_rate_video_paise, notes)
values (
  'Our rental prices', '2026-04-01', 350000, 400000,
  '["50% advance needed to lock your booking dates and time.",
    "6, 8 and 12-hour bookings are priced at a discount.",
    "Overtime is billed per started 30 minutes at half the hourly overtime rate, after a 10-minute grace.",
    "18% GST is additional.",
    "Minimum booking slot is 2 hours.",
    "For bulk bookings or a retainer, call for the best price."]'::jsonb
);

insert into public.rate_card_tiers (rate_card_id, hours, rate_stills_paise, rate_video_paise, sort_order)
select id, t.hours, t.stills, t.video, t.sort
from public.rate_cards, (values
  (2, 650000, 800000, 1), (4, 1300000, 1600000, 2), (6, 1800000, 2200000, 3),
  (8, 2300000, 2600000, 4), (12, 3200000, 3800000, 5)
) as t(hours, stills, video, sort)
where rate_cards.effective_from = '2026-04-01';
