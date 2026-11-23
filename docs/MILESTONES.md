# Release plan, build milestones and go-live checklist

Extracted from PRD Section 23 for quick reference during the build. Full context lives in `PRD.md`.

The path to launch has nine steps, and the build itself is ten milestones (M0 to M9) ordered so that anything touching money is finished and reviewed early. Durations are estimates for a small team working with Claude Code and part-time founder input: about 10 to 14 weeks to go-live.

## Path from today to a build-ready package

| Step | What happens | Output | Done when |
| --- | --- | --- | --- |
| 1. Close the decisions | Founders, CA and a lawyer answer the items in Section 24 (`DECISIONS.md`) | Decision log | Every D-item has an answer or an accepted default |
| 2. Approve this PRD | Founders read, comment, sign off version 1.0 | Frozen PRD; changes go through a change list | All three founders approve |
| 3. Design in Claude Design | Feed the Design Brief; create the design system, then the key screens as clickable prototypes | Design system plus about 25 screens | Front-desk staff walk through the prototype and founders approve |
| 4. Write the rules and test tables | Turn pricing, overtime, GST, numbering and cancellation rules into worked examples the CA signs | Golden test table | CA confirms every example |
| 5. Prepare the Claude Code package | Repository with the PRD, design exports, decision log, test table, CLAUDE.md, milestone plan and blank environment file | Build-ready repository | Claude Code can start M0 with no open questions |
| 6. Set up accounts and services (in parallel) | GitHub, Vercel, Supabase Pro in Mumbai, email domain records, SMS DLT registration, backup bucket, monitoring | Company-owned accounts | Each is owned by two founders with two-step login |
| 7. Build in milestones | Section below; each ends with a demo, tests and founder acceptance | Working app on Staging | All milestones accepted |
| 8. Acceptance testing and training | Seven journeys below run with real scenarios; staff trained; restore drill done; CA reviews sample invoices | Signed acceptance | No open serious defects |
| 9. Go-live and support | Two weeks running beside the old method, then cut over; 30 days of close support | Live studio app | Founders confirm cut-over |

**This export package is the deliverable for Step 5.** Steps 1-4 and 6 are organizational/founder work that happens outside Claude Code. Step 7 (the milestone build itself) has explicitly **not been started** — this package only queues the screens that will support it.

## Build milestones for Claude Code

| Milestone | Scope | Done when |
| --- | --- | --- |
| M0 Foundation | Repository, tests and deployment pipeline, three environments, app shell and design tokens, login, reset, user management, roles, Row Level Security scaffold, audit log | A user can log in and reset a password; role access tests pass |
| M1 Setup and clients | Settings screens, Rate Card, add-ons, sets, tax settings, client master with PAN and GSTIN validation, seed data | Founders can enter the real Rate Card and clients |
| M2 Booking core | Availability engine with database no-overlap rule, create, edit, cancel, statuses, holds, blocks, calendar, 10-day home page, shoot sheet | Two simultaneous overlapping bookings: exactly one succeeds; a booking takes under 3 minutes |
| M3 Leads | Pipeline board, list, follow-ups, convert to booking | A lead becomes a client and an Enquiry in one click |
| M4 Timer | Live Shoot screen, overtime rule, extras prompt, in-app alerts | The worked example in Section 7 produces exactly Rs 7,080 |
| M5 Billing and payments | Five document types, gap-free numbering, tax split, PDFs, approval, email, credit notes, payments with TDS, cheque handling | The golden test table passes; CA approves sample PDFs |
| M6 Contracts and permits | Templates, versions, generation, signed upload, permit checklist | A confirmed booking produces a draft contract and checklist |
| M7 Assets, maintenance, accounts | Register with seed, tickets, vendors, expenses, P&L, ageing, GST register, exports | A month's P&L matches a hand calculation |
| M8 Alerts, backups, hardening | Email and SMS alerts, morning digest, 6 AM schedule, backup pipeline, monitoring, integrity check, security review, accessibility and speed pass | Backup restored into a scratch project and verified |
| M9 Acceptance and go-live | Journeys, training, data load, cut-over | Founders sign off |

## Seven journeys that must pass before go-live

- Lead, then client, then Enquiry, Tentative and Confirmed booking.
- Two staff try to book overlapping times at once, and a slot closer than 60 minutes to another is refused.
- Confirmation creates the advance invoice; a founder approves it; the client receives the email; the advance is recorded; the receipt is issued.
- Shoot day: timer starts on time, runs into overtime, End Shoot records extras.
- Final invoice shows overtime and the advance adjusted; GST is correct; a payment with TDS settles it; the booking becomes Payment Completed.
- Cancellation after an advance: refund voucher or credit note follows the cancellation policy.
- Repair ticket from Reported to Closed creates an expense that appears in the month's P&L.

## Using Claude Code well

- Start each milestone in plan mode and read the plan before any code is written.
- Write the tests for money, tax, numbering and availability first, from the golden test table, then let the code satisfy them.
- Review every database migration by hand; migrations run on Staging before Production.
- Claude Code never receives Production keys; it works against Local and Staging only.
- Keep `CLAUDE.md` current: it holds the project rules (integer paise, no hard deletes, Row Level Security on every table, server clock only, requirement IDs in commit messages).
- Ship in small pieces, each traced to requirement IDs from this PRD.

## Go-live checklist

- All P0 requirements accepted; no open serious defect
- CA has approved the invoice, advance receipt and credit note layouts
- Lawyer has approved contract templates
- Two-step login active for Super Admin and Accounts users
- Restore drill passed within the 4-hour target
- SMS templates approved; test alert received by every founder
- Real Rate Card, add-ons, discounts and studio profile entered
- Staff trained; one-page guides printed for Front Desk and Accounts
- Old booking method kept read-only for 30 days after cut-over

## Status

**Milestones M0-M9 have not started.** This package prepares the ground (Step 5) so that whoever runs the build next can begin M0 directly. Per the user's instruction, the screens below are queued and specified, not built.
