-- Fix continued: a THIRD signature also existed — the original 5-arg version (p_sms only, no
-- p_bell yet, from the very first alerts migration) — which the previous drop (4-arg) didn't
-- touch. With defaults on both p_sms and p_bell, a bare 4-arg call was still ambiguous between
-- the 5-arg and 6-arg overloads. Only the current 6-arg signature should exist.
drop function if exists private.notify_founders(text, text, text, text, boolean);
