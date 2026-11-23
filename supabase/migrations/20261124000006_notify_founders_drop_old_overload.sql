-- Fix: adding p_sms/p_bell as new trailing parameters (with defaults) to notify_founders created
-- a SECOND overload rather than replacing the original 4-arg one — a 4-arg call became
-- genuinely ambiguous between "the real 4-arg function" and "the 6-arg one with both defaults
-- applied". Same class of mistake as create_maintenance_ticket's reorder earlier in this
-- milestone; missed here because adding trailing args looks identical to adding defaults to
-- existing ones, but Postgres treats a changed arg count as a different signature either way.
drop function if exists private.notify_founders(text, text, text, text);
