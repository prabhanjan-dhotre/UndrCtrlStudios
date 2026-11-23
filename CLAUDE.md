# CLAUDE.md — build rules (repo copy)

The authoritative project rules. Read before any milestone work; `docs/` holds the PRD, decisions
(v1.1 + v1.2 addendum), milestones and the golden test table.

1. Money is integer paise; round to the rupee only on an invoice total (BL-09).
2. No hard deletes anywhere; issued documents are immutable once numbered (BL-03).
3. RLS on (and forced on) every table; permissions enforced in the database (AU-01).
4. Server clock is the only time source (NFR-03, TM-02).
5. **Per-set** no-overlap incl. the 60-min reset, enforced by the `booking_sets` GiST exclusion
   (D23 overrides the whole-studio reading of BK-01). Founders can block remaining sets manually.
6. Requirement IDs (AU-xx, BK-xx, BL-xx, …) in every commit message and PR.
7. Plan mode first for every milestone (M0–M9); founder sees a demo before a milestone is "done".
8. Tests before code for money, tax, numbering, availability — `tests/golden.test.ts` asserts
   `docs/GOLDEN-TESTS.md`; a CA correction changes that file first.
9. Migrations reviewed by hand; Staging before Production; backup before production migrations.
10. No Production keys in this repo or in Claude's environment; `.env.example` stays blank.
11. Ship small, in milestone order.

Per-field visibility (D22): module CRUD lives in `profile_permissions` (RLS-enforced); the
sensitive-field switches (`profile_field_visibility`: PAN, amounts, approve buttons, module
visibility) are applied in the API/UI layer on top of module access — masked PAN reveals are
logged to `audit_log` (AU-06).
