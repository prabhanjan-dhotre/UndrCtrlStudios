# Golden test table — money, tax, numbering, availability

Status: **DRAFT — every row awaits CA confirmation (D28).** This file is the single artifact the CA reviews
and signs off; tests in the codebase assert these exact numbers, so a CA correction changes this file first,
then the fixtures, never the pricing code ad-hoc. Amounts are stored as integer paise; display values below
are rupees. Sources: PRD Sections 5, 7, 13; DECISIONS D1–D21; addendum D22–D31.

## G1 — Pricing breakdown (PRD §13 worked example, intra-state client)

Half-day Video + Stills package, add-on, 10% discount on package only, Maharashtra GSTIN.

| Line | Case A (no overtime) | Case B (80-min overtime) |
| --- | --- | --- |
| Package charge | 40,000.00 | 40,000.00 |
| Add-ons | 5,000.00 | 5,000.00 |
| Discount (10% of package) | −4,000.00 | −4,000.00 |
| Overtime | – | 6,000.00 |
| Taxable value | 41,000.00 | 47,000.00 |
| CGST 9% | 3,690.00 | 4,230.00 |
| SGST 9% | 3,690.00 | 4,230.00 |
| Total | 48,380.00 | 55,460.00 |
| Advance (50% of estimate) | 24,190.00 (taxable 20,500.00 + GST 3,690.00) | −24,190.00 adjusted |
| Balance due | – | 31,270.00 |

## G2 — Overtime rounding (PRD §7, must produce exactly ₹7,080)

Video + Stills, booked 10:00–16:00, End Shoot 17:20, grace 10 min, 30-min blocks at half the hourly overtime rate (₹4,000/hr ⇒ ₹2,000/block).

| Check | Expected |
| --- | --- |
| Overtime minutes | 80 (beyond grace ⇒ ALL of it billed) |
| Rounded up to | 90 min = 3 blocks |
| Overtime charge | 3 × 2,000.00 = 6,000.00 |
| GST 18% | 1,080.00 |
| Overtime line incl. GST | **7,080.00** |
| Edge: ended at 16:10 | 10 min ≤ grace ⇒ 0.00 |
| Edge: ended at 16:11 | 11 min ⇒ rounds to 30 min ⇒ 1 block ⇒ 2,000.00 + GST 360.00 |
| Edge: ended at 16:41 | 41 min ⇒ 60 min ⇒ 2 blocks ⇒ 4,000.00 + GST 720.00 |

## G3 — GST split by place of supply (D6; the rule is a setting)

| Client | Place of supply | Split |
| --- | --- | --- |
| GSTIN starts 27 (Maharashtra) | Maharashtra | CGST 9% + SGST 9% |
| GSTIN starts 29 (Karnataka) | Karnataka | IGST 18% |
| No GSTIN (individual) | Default Maharashtra | CGST 9% + SGST 9% |
| Setting flipped to "always studio's state" (immovable-property reading) | Maharashtra regardless | CGST 9% + SGST 9% |
| Unregistered client, taxable ≥ 50,000.00 | – | Invoice must carry name, address, state + state code |

## G4 — Rounding and formats

| Check | Expected |
| --- | --- |
| Storage | Integer paise everywhere; only the invoice TOTAL rounds to the nearest rupee (BL-09) |
| 48,380.49 total | prints 48,380.00? **No** — rounds to 48,380.00 only from 48,380.49? → nearest rupee = 48,380.00; 48,380.50 → 48,381.00 (half-up — CA to confirm half-up vs half-even) |
| Grouping | Lakh/crore: ₹1,28,340.00 never ₹128,340.00 |
| Amount in words | "Rupees … only", Indian system (lakh, crore) |
| Dates / times | 24 Sep 2026 · 12-hour IST |

## G5 — Document numbering (BL-02/03, D27)

| Check | Expected |
| --- | --- |
| Format | PREFIX/YY-YY/NNNN, ≤ 16 chars, one series per document type |
| FY restart | Series restarts at 1 April (FY Apr–Mar) |
| Start offset | Each series starts at the founder-entered number continuing the paper series (editable only until that series' first issue) |
| Assignment | Only at founder approval, inside a locked transaction; two simultaneous approvals yield consecutive numbers, never a duplicate |
| Drafts | Never numbered; discarded drafts leave no gaps |
| Issued docs | Frozen; correction = credit note / new document; a cancelled document keeps its number forever |

## G6 — Availability, per set (D23)

Sets: Cyclorama Wall, Living Room, Bedroom, Functional Kitchen, Podcast Vertical, Foyer Table, Multiple Backdrop Movable Wall (books like a set). Reset gap 60 min per set; minimum slot 2 h; call time billed and counted (D5).

| Scenario | Expected |
| --- | --- |
| Booking A: Cyclorama 10:00–16:00 confirmed; Booking B: Living Room 10:00–16:00, different client | **Both succeed** (concurrent sets) |
| Booking C: Cyclorama 16:30–18:30 | **Refused** — inside Cyclorama's 60-min reset after A (earliest 17:00) |
| Booking D: Living Room 17:00–19:00 | Succeeds (Living Room's own gap only) |
| Two simultaneous submissions for Cyclorama 10:00–12:00 | Exactly one wins, at the database (GiST exclusion), the loser gets the conflict screen |
| "Block remaining sets" on A | Founder-block rows on all other sets 9:00–17:00 (incl. call + reset); they refuse bookings but show as blocks, not shoots |
| Tentative hold | Blocks its sets for 48 h, then auto-expires and frees them |
| No-show | "Mark no-show" available only while the timer has not started (D31) |

## G7 — Payments (PY-02/03)

| Check | Expected |
| --- | --- |
| Cash 2,00,000.00 from one client in a day | Warn at the limit; block above it without Super Admin override |
| Cheque bounce | Payment reversed (new reversal row, original kept), invoice reopens, founders alerted |
| Overpayment | Warn when amount exceeds due |
| Cash + TDS = due | Invoice → Paid; all invoices paid → booking → Payment Completed |
