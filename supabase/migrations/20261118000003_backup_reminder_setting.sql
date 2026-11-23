-- D16: manual export instead of an automated pipeline — tracks when the last one was taken so
-- Configuration can show a visible reminder (per the top-risk mitigation in DECISIONS.md).
insert into public.settings (key, value) values
  ('backup', jsonb_build_object('last_export_at', null))
on conflict (key) do nothing;
