-- Fix: asset_number_counters and maintenance_number_counters were both created without RLS
-- enabled, the same oversight contract_number_counters had in M6 (caught there by the security
-- advisor, same fix here) — touched only via their SECURITY DEFINER next_*() functions, which
-- bypass RLS as the function owner, same as booking_number_counters.
alter table public.asset_number_counters enable row level security;
alter table public.asset_number_counters force row level security;
alter table public.maintenance_number_counters enable row level security;
alter table public.maintenance_number_counters force row level security;
