-- Fix: contract_number_counters was created without RLS enabled at all (flagged ERROR by the
-- security advisor), unlike booking_number_counters which has RLS enabled with no policies
-- (touched only via the SECURITY DEFINER next_contract_number(), which bypasses RLS as the
-- function owner). Same treatment here.
alter table public.contract_number_counters enable row level security;
alter table public.contract_number_counters force row level security;
