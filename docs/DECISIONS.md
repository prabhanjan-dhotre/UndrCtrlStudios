# Open decisions, assumptions and risks

Extracted from PRD Section 24 for quick reference during the build. Full context, including the reasoning behind each answer, lives in `PRD.md`.

**All twenty-one decisions have now been answered** by the founders, CA and lawyer. A handful (D8, D14, D15, D17, D18) still need a small follow-up action — entering real numbers, confirming a list, or a periodic risk review — noted per row below.

## Decision register

| ID | Decision | Who answered | Answer | Follow-up needed |
| --- | --- | --- | --- | --- |
| D1 | Minimum slot: 2 hours (founders) or 3 hours (brief) | Founders | 2 hours, editable | None — closed |
| D2 | Bookable hours: 24 hours or 7 AM to 10 PM | Founders | 24 hours, editable | None — closed |
| D3 | Cyclorama Wall size: 14 x 15 ft or 15 x 13 ft | Founders | 15 x 13 ft | None — closed |
| D4 | Rate Card: hourly, half-day, full-day rates for Stills and Video plus Stills; hours in a half-day and a full-day | Founders | Replaced with the fixed-duration package structure in Section 5's Rate Card, with real rates entered | None — closed |
| D5 | Is the call-time hour billed and does it count toward the minimum slot | Founders | Yes to both | None — closed |
| D6 | SAC code 998387 and the CGST plus SGST versus IGST rule | CA | SAC 998387; split by client's state | None — closed |
| D7 | Overtime rounding and grace | Founders | 10 minutes free, then 30-minute blocks at half the hourly rate; grace period, block length and block rate are all editable in Settings | None — closed |
| D8 | Add-on prices: crew, electricity, backdrops, props | Founders | At actuals by default, editable per add-on | Founders still need to enter the real current rates into Settings |
| D9 | Discount rules and percentages; retainer terms | Founders | Templates left blank; retainer is P1 | Founders fill in templates in Settings when ready |
| D10 | Cancellation, refund and no-show policy | Founders, lawyer | No automatic fee; Studio Manager decides each case with a typed reason | None — closed |
| D11 | Advance documents: proforma plus receipt voucher plus final invoice, or two tax invoices | CA | Proforma, receipt voucher, final invoice | None — closed |
| D12 | Optional monthly payroll total in the P&L | Founders | Included as an optional line | None — closed |
| D13 | Depreciation tracking | CA | Tracked using the Written Down Value (WDV) method; method editable per asset or category; an existing asset's current book value can be entered directly | None — closed |
| D14 | Legal review: contract clauses, stamp duty, privacy notice, breach runbook | Lawyer | Templates have been reviewed | Keep the ability to update reviewed templates later (already covered by CT-01/CT-06 versioning) |
| D15 | Studio legal name, GSTIN, PAN, address, bank account, signatory, logo | Founders | Still placeholders | Founders must supply real values before M5 |
| D16 | Point-in-time recovery at USD 100 a month, or 6-hourly dumps only | Founders | Manual backup/export instead of an automated pipeline; invoice files and photos stored on Google Drive | See PRD Section 21's rewritten backup approach |
| D17 | SMS provider and DLT registration (entity, sender name, templates) | Founder with provider | Dropped — in-app notifications and emails to founders and clients instead of SMS | Founders to confirm the exact list of client-facing notification emails (NT-08) |
| D18 | Who owns domain, GitHub, Vercel, Supabase, email and backup accounts | Founders | Developer-owned | Founders should periodically review this as a continuity risk |
| D19 | Who is "the studio owner" who approves invoices: any founder, or named ones | Founders | Any Super Admin (displayed to staff as "Founder") | None — closed |
| D20 | Payment terms on the final invoice and any late fee | Founders | Due on receipt; no late fee; editable in Settings | None — closed |
| D21 | Aggregate turnover under the studio's PAN for the e-invoicing test | CA | Below Rs 5 crore; e-invoicing is P1 | None — closed |

## Assumptions

- One studio at one address; no second branch.
- The studio is under the regular GST scheme, not the composition scheme.
- All amounts are in rupees; English is the only language.
- The financial year runs 1 April to 31 March.
- The billed party is the client company (or the individual, for unregistered clients).
- Staff use company-controlled devices and their own User IDs.
- Shoots take place inside the studio; location shoots are out of scope.

## Top risks

| Risk | Effect | Mitigation |
| --- | --- | --- |
| No SMS channel means an alert can be missed if email isn't checked | An urgent event (cheque bounce, shoot badly overrunning) reaches founders slower than SMS would have | In-app bell plus email is the accepted trade-off [D17]; revisit if founders find it too slow in practice |
| Manual export is only as good as the last time someone ran it | A founder forgets to export, and the app's real disaster-recovery window is longer than hoped | Build a visible reminder/checklist for taking the export regularly, and test that a taken export actually restores |
| Tax treatment differs from what is assumed | Invoice layouts and tax split need rework | CA reviews the golden test table early; the tax split and document flow are settings |
| Rates and policies not supplied in time | Pricing and cancellation cannot be tested | D4 and D9 are now closed; D8's real add-on rates still need entering |
| Staff keep using chats and notebooks | Data in the app is incomplete | Two-week parallel run, training, founder reviews home page daily |
| Code quality from AI-assisted building | Hidden defects in money or booking logic | Tests first for critical rules, database-level rules, manual migration review, security review, export/restore check |
| Vendor plan or price changes | Cost or feature surprises | Adapters for outside services; quarterly review of plans |
| Developer-owned accounts [D18] | Founders could lose access to the app if the developer relationship ends | Periodic review; consider moving to founder ownership once the app is stable |

## Status

**Closed, with five small follow-ups.** All 21 decisions now have a real answer rather than a PRD-assumed default (see the register above). Before M1/M5/M8 respectively, someone still needs to: enter the real add-on rates (D8), supply the studio's real legal/GSTIN/bank details (D15), confirm the exact list of client-facing notification emails (NT-08, from D17), and periodically review the developer-owned-accounts arrangement (D18). None of these block starting M0.

Two items surfaced by the Claude Design screens are still genuinely open and are NOT covered by this decision register — they need a founder decision of their own, tracked in `PRD.md`:
- Whether the default permit-type list (Section 10) should include "Electricity NOC," "Location permit" and "Fire safety clearance," as one designed booking screen shows, instead of or alongside the PRD's original five defaults.
- Whether "Mark no-show" should remain available once a shoot's timer has actually started (Section 7).
