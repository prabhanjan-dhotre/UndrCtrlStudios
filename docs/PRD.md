
# UndrCtrl Studios — Booking & Invoicing App: PRD
·

## 1. Purpose and how to use this document
This PRD (Product Requirements Document: the written "what and why" of a product) tells Claude Code what to build and Claude Design what to draw, for one internal web app that runs UndrCtrl Studios, Andheri West, Mumbai.
The app is used only by the three founders and their staff. Clients never log in. It carries one booking from first enquiry to final payment: lead, booking, contract, permits, shoot-day timer, GST invoices, payments, and simple books. It also tracks the studio's fixed assets and their repairs.

| Item | Value |
| --- | --- |
| Version | 0.1, draft for founder review |
| Approvers | The three founders (Super Admins) |
| Readers | Founders (approve), Claude Design (screens), Claude Code (build) |
| Companion document | Claude Design Brief (separate doc, built from Sections 4 to 16 of this PRD) |
How to read it
- Every requirement has an ID such as BK-07 (Booking, number 7). Claude Code will build and test against these IDs.
- Priority: P0 = must exist at launch; P1 = build right after launch; P2 = later, only if it earns its place.
- A marker like [D3] means a founder decision is still open. All of them are collected in Section 24, each with the default this PRD assumes.
- Technical words are explained in plain language when first used and again in the Glossary (Section 25). Analogies are used where they help.

## 2. Inputs reviewed and how conflicts were resolved
The five ChatGPT volumes are outlines, not specifications, so this PRD uses them only as a checklist of topics; the founders' answers and your brief carry the real detail.
What the ChatGPT volumes contain. Volumes 1, 3, 4, 5 and 6 each hold three headings with the same filler sentence under each ("Expand this section during implementation"). Volume 2 was not uploaded. What is useful: the module list, the core entity names, the screen list (Login, Dashboard, Booking Calendar, Client Master, Invoice screens) and the idea of a Claude Code build pack. What is dropped:
- Razorpay: the founders confirmed payments are recorded manually by staff.
- WhatsApp: the founders chose email and SMS only.
- Resource scheduling: the whole studio is booked as one unit, so there is one calendar, not one per set.
What the founders told us, and how it is used

| Topic | Founders' answer | How this PRD uses it |
| --- | --- | --- |
| Sets | 8 items: Cyclorama Wall, Living Room, Bedroom, Functional Kitchen, Podcast, Vertical Foyer Table, Multiple Backdrop, 2 Movable Walls | Seeded as the Sets list. Used for prep planning only, never for availability or price |
| Pricing | Same for every set; booking unit is a mix of hourly, half-day and full-day | One Rate Card with hourly, half-day and full-day packages (Section 5) |
| Booking scope | The client books the entire studio, whichever sets they use | One studio calendar; a booking may tick the sets it plans to use |
| Who books | Always studio staff | No public booking site; no client portal |
| Advance | 50% of the booking amount | Advance invoice is 50% of the estimated total |
| Statuses | Enquiry, Tentative, Confirmed, Payment Completed | Kept, with three states added (Section 6) |
| GST | Registered, 18%, SAC 998387 | Defaults on every invoice; CA to confirm the SAC [D6] |
| Payments | Cash, UPI, bank transfer, card, cheque, or a mix; recorded manually | Payment entry screen, no payment gateway |
| Overtime | Stills Rs 3,500 per extra hour; Video plus Stills Rs 4,000 per extra hour; both plus GST | Overtime rates in the Rate Card |
| Add-ons | Extra crew, electricity, extra backdrops, props | Add-on catalogue |
| Discounts | Long-duration, repeat client, monthly retainer | Named discount templates; retainer moves to P1 |
| Contracts | Vary by shoot type; PDF download and manual signing is enough | Templates per shoot type, no e-signature |
| Permits | Depend on shoot type; the client is mostly responsible | Light checklist per booking |
| Assets | 28 line items listed | Seeded into the Asset Register |
| Maintenance | External vendors; Reported, Assigned, In Progress, Resolved, Closed | Exactly that workflow |
| Accounts | Basic: revenue, expenses, simple P&L; salaries handled separately | Section 14 |
| Roles | Super Admin, Studio Manager, Front Desk, Accounts; no client role | Section 4 |
| Notifications | Email and SMS, founders only | Section 15 |
| Leads | Instagram DM, phone, referral; New, Contacted, Studio PDF sent, Converted, Lost; prefer manual follow-up | Section 8; reminders, not auto-replies |
Where your brief and the founders' answers disagree. Each is built as a setting so the answer can change without new code.

| Item | Your brief | Founders' answers | PRD default |
| --- | --- | --- | --- |
| Minimum slot | 3 hours | 2 hours | 3 hours, editable [D1] |
| Opening hours | 24 hours | 7 AM to 10 PM, 7 days | 24 hours, editable [D2] |
| Number of sets | 6 sets plus a backdrop wall | 8 items | 8 items, as listed |
| Cyclorama Wall size | 14 x 15 ft | 15 x 13 ft | Not stored as a rule; confirm for the brochure [D3] |
| Who is notified | Invoices go to the client by email | Notifications go to founders only | Both: alerts go to founders; documents go to clients only after a founder approves |
| Booking statuses | Not specified | Four statuses, no cancelled or in-shoot state | Four kept, plus In Progress, Shoot Completed and Cancelled |
Gaps nobody answered. Rates, cancellation and refund terms, overtime rounding, whether the call-time hour is billed, add-on prices, discount percentages and depreciation. Each is a decision in Section 24 with a proposed default, so nothing blocks the build.

## 3. Goals, scope and success measures
The app replaces chats, notebooks and spreadsheets with one system where no slot is double-booked, every rupee is invoiced and traced, and no client or booking record is ever lost.
Design principles (each has an analogy so the reasoning is easy to hold)
- One studio, one calendar. The founders rent the whole studio to one client at a time, like hiring an entire banquet hall: which tables the client uses does not change who else can book. Sets are recorded for prep, never for availability.
- Records are reversed, never erased. Like a bank passbook, a wrong entry is fixed by a new correcting entry, not by tearing out the page. Invoices, payments and bookings are never hard-deleted.
- The database is the referee. Rules such as "no overlapping bookings" and "no gaps in invoice numbers" are enforced inside the database, so two staff clicking at the same moment cannot break them.
- Settings, not code. Rates, hours, minimum slot, GST rate and overtime rules live in a Settings screen, so a founder changes them without a developer.
- Founders approve money. No invoice reaches a client until a founder confirms it.
Scope

| Area | P0: launch | P1: soon after | P2 or out |
| --- | --- | --- | --- |
| Access | Login by custom User ID, user management, password reset, four roles, 2-step login for Super Admin and Accounts | 2-step login extended to Studio Manager and Front Desk | Client portal (out) |
| Sales | Leads, client master, booking calendar, 10-day home page | Monthly retainer clients | Public booking page (out) |
| Shoot day | Timer with overtime, sets and add-ons, contract and permit checklists | Preventive maintenance schedule |  |
| Money | Advance and balance GST invoices, credit notes, payment recording, expenses, simple P&L | GSTR-1 style export, e-invoice fields, depreciation view | Payment gateway, Tally export |
| Studio | Asset register, maintenance tickets, calendar blocks | Asset QR labels | Inventory of consumables |
| Platform | Email and SMS alerts to founders, audit log, backups | Weekly restore test report | WhatsApp (P2) |
| Out of scope | Payroll, full double-entry accounting, e-signature, automated marketing replies |  |  |
Success measures

| Measure | Target | How it is checked |
| --- | --- | --- |
| Double bookings | 0 | Database rule; automated test |
| New booking entered by front desk | Under 3 minutes | Timed in acceptance testing |
| Invoice numbers | Consecutive, no gaps, no repeats within a financial year | Automated test; monthly report |
| Invoice reaches client after founder approval | Under 2 minutes | Email log |
| Data loss if the system fails | At most 6 hours at launch; a few minutes once point-in-time recovery is on (Section 21) | Quarterly restore drill |
| Month-end profit and loss | Under 5 minutes, exportable for the CA | Accounts screen |
| Founders' morning view | Today and next 10 days visible in one screen | Home page |

## 4. Users, roles and permissions
Four roles, all internal: Super Admin (the founders), Studio Manager, Front Desk and Accounts. Clients have no login; staff act on their behalf.
Permission matrix. Think of it as a set of keys on a keyring: each role holds only the keys its job needs.

| Module | Super Admin | Studio Manager | Front Desk | Accounts |
| --- | --- | --- | --- | --- |
| Home page | Everything | Everything except money widgets | Bookings and follow-ups | Money widgets |
| Leads | Full | Full | Create, edit | View |
| Clients | Full | Full | Create, edit; PAN masked | View, PAN visible |
| Bookings | Full, may override rules | Create, edit, cancel; override with reason | Create, edit up to Tentative; cannot confirm or cancel a Confirmed booking | View |
| Shoot-day timer | Full, may correct times | Start, stop, correct with reason | Start, stop | View |
| Contracts | Full | Full | Generate, upload signed copy | View |
| Permits | Full | Full | Update status | View |
| Assets | Full | Full | View | View |
| Maintenance | Full | Full | Report, update | View |
| Invoices: draft and edit | Full | Edit drafts | View | Edit drafts |
| Invoices: approve and send | Yes | Only if a founder grants it | No | No |
| Payments | Full | Record | Record; cannot edit | Record, correct, reverse |
| Expenses | Full | Enter | None | Enter, edit |
| Reports and P&L | Full | Booking reports only | None | Full |
| Settings (rates, GST, templates) | Full | View | None | View tax settings |
| User management | Full | None | None | None |
| Audit log | View | None | None | None |
Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| AU-01 | Permissions are enforced in the database (Row Level Security: the database checks the user's role on every read and write), not only by hiding buttons | P0 |
| AU-02 | The right to approve and send invoices is a separate permission, held by Super Admin by default and grantable to Studio Manager | P0 |
| AU-03 | Overriding a rule (minimum slot, opening hours) needs Studio Manager or above and a typed reason, stored in the audit log | P0 |
| AU-04 | Reducing the 60-minute gap between two bookings is Super Admin only | P0 |
| AU-05 | Users are deactivated, never deleted, so old records keep their author | P0 |
| AU-06 | PAN is masked in lists (ABCDE****F) and shown in full only where the role allows; each full view is logged | P1 |
| AU-07 | Expected size: 3 founders plus up to 8 staff users | Info |

## 5. Studio configuration and business rules
Every rule that could change, such as hours, minimum slot, rates and GST, lives on one Settings screen that only Super Admin edits. Changes apply to new bookings only; old bookings keep the rate they were quoted.
Studio profile (used on every invoice and contract). Legal name, address, GSTIN, PAN, state code (Maharashtra is 27), SAC code, bank account for payment, logo, authorised signatory and invoice footer terms. The founders have not yet supplied the legal name, GSTIN or bank details.
Sets and facilities (seeded from the founders' list)

| # | Set | Note |
| --- | --- | --- |
| 1 | Cyclorama Wall | White curved wall, one of the largest in Mumbai; size to be confirmed [D3] |
| 2 | Living Room Set |  |
| 3 | Bedroom Set |  |
| 4 | Functional Kitchen Set | Working kitchen |
| 5 | Podcast Set | Without microphones and cameras |
| 6 | Vertical Set | Foyer table set-up |
| 7 | Multiple Backdrop Set | Wall for hanging several backdrops |
| 8 | Movable Walls (2) | Divider walls, finished on both sides |
Facilities included with every booking and shown on the booking sheet: green room, ensuite washroom.
Booking rules (all editable in Settings)

| Rule | Default | Note |
| --- | --- | --- |
| Bookable window | 24 hours, 7 days | Founders said 7 AM to 10 PM [D2] |
| Minimum slot | 3 hours | Founders said 2 hours [D1] |
| Call time | Optional, up to 60 minutes before shoot start | Counted inside the slot and billed at the normal rate [D5] |
| Gap between two bookings | 60 minutes, enforced by the database | Reset and cleaning time. Super Admin only can shorten it for one booking |
| Time steps | 30 minutes | Start and end land on :00 or :30 |
| Tentative hold | 48 hours, then founders are alerted | Staff decide; nothing is released automatically |
| Advance | 50% of the estimated invoice total | Includes GST |
| Overtime | Billed per started 30 minutes at half the hourly overtime rate, after a 10-minute grace | Proposed [D7] |
| Financial year | 1 April to 31 March | Drives invoice numbering |
Rate Card. The founders said the booking unit is a mix and that pricing is the same for all sets, but no rates were shared [D4]. The Rate Card holds them, versioned by effective date.

| Package | Hours included | Rate: Stills | Rate: Video plus Stills | Overtime per extra hour |
| --- | --- | --- | --- | --- |
| Hourly | Chosen, at least the minimum slot | To be supplied | To be supplied | Rs 3,500 stills; Rs 4,000 video plus stills |
| Half-day | To be supplied | To be supplied | To be supplied | Same as above |
| Full-day | To be supplied | To be supplied | To be supplied | Same as above |
All rates are before GST. When staff pick an hourly booking and a half-day or full-day package would cost less, the screen suggests the cheaper package.
Add-on catalogue. Extra crew, electricity, extra backdrops, props. Each has a name, unit (per person, per hour, per item, flat), rate and an "at actuals" option for items priced after the shoot [D8].
Discount templates. Long-duration (for example 10 hours or more) and Repeat client (for example 3 or more completed bookings). Percentages and thresholds are set by the founders [D9]. A discount applies to the package charge only, shows as its own line on the invoice, and any manual discount needs a reason. Monthly retainer is P1 (Section 3).
Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| ST-01 | Settings screen for studio profile, booking rules, Rate Card, add-ons, discount templates, tax settings, and the studio PDF sent to leads | P0 |
| ST-02 | Rate Card is versioned; a booking stores a snapshot of the rates it was quoted, so later rate changes never alter it | P0 |
| ST-03 | Sets list is editable (add, rename, deactivate); it never affects availability or price | P0 |
| ST-04 | Every settings change is written to the audit log with old and new value | P0 |

## 6. Booking module
A booking reserves the whole studio for one client over one time window, and the database itself refuses any overlap. It is the spine of the app: leads feed it, and the timer, contract, permits, invoices and payments all hang off it.
Booking lifecycle
The founders' four statuses (Enquiry, Tentative, Confirmed, Payment Completed) are kept. In Progress, Shoot Completed and Cancelled are added because a real shoot passes through them and a booking can also fall through.

| Status | Meaning | Blocks the calendar? | Moved by | What it triggers |
| --- | --- | --- | --- | --- |
| Enquiry | Client is exploring dates; nothing held | No | Front Desk and above | Nothing |
| Tentative | Slot held for the client; 48-hour hold | Yes | Front Desk and above | Alert to founders when the hold is about to expire |
| Confirmed | Client has agreed | Yes | Studio Manager and above | Draft advance invoice; draft contract; permit checklist |
| In Progress | Studio time has started; timer runs | Yes | Automatic at scheduled start | Timer screen and overrun alerts |
| Shoot Completed | Timer stopped | Yes, until the gap ends | Front Desk and above | Draft balance invoice |
| Payment Completed | Every invoice fully paid, including any tax deducted by the client | No | Automatic | Booking closes |
| Cancelled | Booking will not happen; reason recorded | No | Studio Manager and above | Slot released; credit note check; founders alerted |
Home page after login: the next 10 days. One screen for founders and managers.
- A strip of counts: shoots today, timers running, invoices awaiting approval, balances outstanding, follow-ups due.
- A 10-day agenda grouped by date. Each row shows time range (with call time), client, shoot type, status, payment state, and small warning marks for unsigned contract, permit pending or advance unpaid.
- A "Needs attention" column: holds about to expire, timers in overtime, invoices to approve, leads overdue for follow-up, open repair tickets.
- A prominent New Booking button. Each row opens, edits or cancels its booking.
Calendar screen. Day, week and month views on a 24-hour grid, coloured by status. Clicking an empty slot starts a new booking with that time filled in. Studio blocks (repair work, holiday, founders' own use) appear greyed and cannot be booked over.
New booking: one page, five sections
- Client. Search an existing client by name, phone or GSTIN, or add a new one.
- Slot. Date, call time (optional), shoot start, end. The screen shows availability as staff type and explains any clash in plain words.
- Shoot brief. Type, green room, sets, equipment, electricity, crew, special needs.
- Pricing. Package, add-ons, discount, live estimate with GST and the 50% advance.
- Review and save as Enquiry, Tentative or Confirmed.

| Field | Rule |
| --- | --- |
| Client type | Company with GST, Company without GST, or Individual |
| Company name | Required for companies |
| Contact name | Required |
| Mobile | Required; 10-digit Indian number, stored as +91 |
| Email | Required; validated; invoices go here |
| Office address | Required for companies; needed on GST invoices |
| PAN | Format AAAAA9999A; required for companies, optional for individuals |
| GSTIN | 15 characters; format and check digit verified; characters 3 to 12 must equal the PAN; first two digits give the state |
| Shoot type | Still, Video, or Video plus Stills (this decides the overtime rate) |
| Green room | Yes or No |
| Sets planned | Tick any of the 8 sets; optional |
| Lights and equipment | Pick from the studio equipment list, plus a free-text note |
| Electricity | Yes or No, with note on extra load (for example heavy lighting or a kitchen shoot) |
| Other needs | Crew size, people on set, food, smoke or haze, live animals, alcohol |
| Discount | Template or manual; manual needs a reason |
Editing and cancelling
- Edits are allowed at any time and kept in a change history. Changing the time re-checks availability.
- Once an invoice is issued it cannot be altered; a change in amount creates a new invoice or a credit note (Section 13).
- Cancelling asks for a reason, applies the cancellation policy [D10], releases the slot and alerts the founders.
Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| BK-01 | Two bookings may never overlap, and there is always at least the configured gap (default 60 minutes) after a booking ends. Enforced by a database exclusion rule, so simultaneous clicks cannot both succeed | P0 |
| BK-02 | Slot length at least the configured minimum; start and end on 30-minute steps; overrides need Studio Manager and a reason | P0 |
| BK-03 | Call time is optional, up to 60 minutes, and is part of the slot | P0 |
| BK-04 | Bookings that cross midnight work; all times are stored in UTC and shown in India Standard Time | P0 |
| BK-05 | Tentative bookings hold the slot for 48 hours, then alert the founders; nothing is released automatically | P0 |
| BK-06 | Confirming a booking creates a draft advance invoice and a draft contract, and a permit checklist for the shoot type | P0 |
| BK-07 | Home page shows the next 10 days with the counts and Needs Attention column described above | P0 |
| BK-08 | Calendar with day, week and month views and studio blocks | P0 |
| BK-09 | Client search before creation to prevent duplicates; a phone number or GSTIN already on file is flagged | P0 |
| BK-10 | GSTIN and PAN validation as in the field table | P0 |
| BK-11 | Every edit, status change and cancellation is written to the audit log | P0 |
| BK-12 | A printable one-page Shoot Sheet for the crew: times, sets, equipment, electricity, contact, permit status | P0 |
| BK-13 | "Rebook" copies a past booking for a repeat client | P1 |
| BK-14 | Drag a booking on the calendar to reschedule, with the same conflict check | P1 |
| BK-15 | Booking number format BK-2026-0001, one series per calendar year | P0 |

## 7. Shoot-day timer, overtime and actuals
The timer starts by itself when the booked slot starts, including the call-time hour, and runs until a staff member presses End Shoot; any time beyond the booked end is billed as overtime on the balance invoice. Think of a parking meter that starts when the car arrives and only the minutes beyond the paid time are charged extra.
How it behaves
- The clock lives on the server, not on the screen. Refreshing the page, switching to a phone, or two staff watching at once all show the same time.
- The Live Shoot screen shows time elapsed, time left in the booked slot, and a colour: green, amber in the last 30 minutes, red once overtime begins.
- End Shoot asks for confirmation, records the end time, then asks: "Were any extra items used?" Staff add extra crew, backdrops, props or electricity, which flow into the balance invoice draft.
- A Report Damage button on the same screen opens a maintenance ticket linked to the booking, and can add a damage charge to the invoice.
- Only Studio Manager or above can correct a start or end time, and must type a reason. The old value is kept in the audit log.
Overtime rule (proposed [D7])
- Overtime is the time between the booked end and the moment End Shoot is pressed.
- Overtime of 10 minutes or less is free. Beyond that, all of it is billed, rounded up to the next 30 minutes.
- Each 30-minute block costs half the hourly overtime rate for the shoot type: Rs 3,500 an hour for Stills, Rs 4,000 an hour for Video plus Stills, plus GST.
- Finishing early does not reduce the bill, because the studio was held for the full slot.
Worked example (illustration only, not a quote). A Video plus Stills booking runs 10:00 to 16:00 and End Shoot is pressed at 17:20. Overtime is 80 minutes, which rounds up to 90 minutes, or 3 blocks of Rs 2,000 = Rs 6,000. GST at 18% adds Rs 1,080, so the balance invoice carries Rs 7,080 for overtime.
Alerts. In-app alerts go to whoever is logged in. Founders also get email and SMS when:
- a shoot goes past its booked end by 30 minutes,
- a running shoot will eat into the next booking's call time,
- the timer has not been stopped an hour after the booked end.
Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| TM-01 | Timer starts automatically at the slot start (call time included) for a Confirmed booking | P0 |
| TM-02 | Start, end and correction times are stored as server timestamps; the screen only displays them | P0 |
| TM-03 | End Shoot records the end time, calculates overtime by the rule above and adds it to the balance invoice draft | P0 |
| TM-04 | Overtime rates come from the Rate Card by shoot type; grace and block size come from Settings | P0 |
| TM-05 | Manager correction of times needs a reason and is audited | P0 |
| TM-06 | Extra-items prompt at End Shoot feeds add-on lines to the draft invoice | P0 |
| TM-07 | Overrun and forgotten-timer alerts as listed above | P0 |
| TM-08 | No-show: a Manager can mark the booking Shoot Completed with end time equal to booked end, so the booked hours are still billed [D10] | P0 |
| TM-09 | Report Damage creates a linked maintenance ticket | P1 |

## 8. Leads and query management
The leads module makes sure no enquiry from Instagram, a phone call or a referral is forgotten; it reminds staff to follow up but never messages anyone by itself, because the founders prefer personal follow-up. Think of it as a shop's visitor book with a to-do list attached to every name.
Pipeline (the founders' statuses)
A lead is a person or company showing interest, possibly with no dates yet. A booking in Enquiry status (Section 6) exists only when dates are being discussed. Converting a lead creates the client record and an Enquiry booking in one click.
Lead record. Name, company, phone, email, source, referrer name (for referrals), Instagram handle, what they want (shoot type, rough dates, notes), assigned staff member, status, next follow-up date and note, lost reason. A timeline lists every call, message and note with who logged it and when.
Sources. Instagram DM, Phone, Referral, and two extras kept ready in the list: Walk-in and Email. Founders can add sources in Settings.
Lost reasons. Price, Dates not available, Chose another studio, No response, Not a fit, Other.
Screens. A board with one column per status (drag a card to change status), and a list with filters for source, assignee, and overdue follow-up. A Follow-ups Due Today panel appears on the home page.
Studio PDF. One current PDF (brochure and rate information) is uploaded in Settings. Pressing "Studio PDF sent" on a lead stamps the date and moves the status. Staff can download it to send on Instagram, or email it from the app.
Simple funnel report. Leads by status, conversion rate by source, average days from New to Converted, and lost reasons, by month.
Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| LD-01 | Create, edit and assign leads with the fields above | P0 |
| LD-02 | Statuses New, Contacted, Studio PDF Sent, Converted, Lost; Lost needs a reason | P0 |
| LD-03 | Every lead has a next follow-up date; overdue leads show in red and on the home page | P0 |
| LD-04 | Activity timeline with call, message and note entries | P0 |
| LD-05 | Duplicate warning when a phone number or email already exists | P0 |
| LD-06 | Convert to booking: creates the client if new, creates an Enquiry booking with details copied, links both, marks the lead Converted | P0 |
| LD-07 | Studio PDF upload in Settings and a "sent" action that logs date and channel | P0 |
| LD-08 | Board view and list view with filters | P0 |
| LD-09 | Funnel report by month and source | P1 |
| LD-10 | No automatic replies or bulk messages to leads | Rule |

## 9. Contract management
Each confirmed booking gets a contract built automatically from the template for its shoot type; staff download the PDF, the client signs on paper, and the signed scan is uploaded back. This matches the founders' answer that contracts vary by shoot type and that a PDF with manual signing is enough.
Flow
Templates. One per shoot type to start: Still Photography, Video Production, Video plus Stills, Podcast or Interview, and Other. A template is formatted text with merge fields that the app fills from the booking, for example client company, booking number, date and slot, rate, advance amount and overtime terms. A reusable clause library (damage and liability, cancellation and refund, overtime, clean-up, fire safety, smoking and alcohol, force majeure, governing court) lets the founders assemble templates without retyping.
Versions. Editing a template creates a new version. A contract remembers the exact version and wording it was generated from, like a photocopy kept in the file, so later template edits never change a signed agreement.
Statuses. Draft, Sent, Signed, Waived (a Manager skips it, with a reason) and Void. Contract numbers follow CT-2026-0001.
Reminders. If a Confirmed booking has no Signed contract 24 hours before it starts, the founders are alerted and the booking row shows a red "Unsigned" mark. The shoot is never blocked automatically; the founders decide.
The app supplies the mechanics, not the legal wording. The clause text and the question of stamp duty on agreements in Maharashtra need a lawyer's review before launch [D14].
Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| CT-01 | Template manager: create and edit templates per shoot type, with merge fields and versions | P0 |
| CT-02 | Clause library reused across templates | P1 |
| CT-03 | Contract generated as a draft when a booking is Confirmed; preview and edit before sending | P0 |
| CT-04 | Download as PDF; email to the client with Studio Manager or above approval | P0 |
| CT-05 | Upload the signed scan (PDF or image, up to 10 MB); status changes to Signed with date and name of signatory | P0 |
| CT-06 | Frozen text: each contract stores the version it was generated from | P0 |
| CT-07 | Unsigned-contract alert 24 hours before the shoot | P0 |
| CT-08 | Contract files are stored in a private bucket, backed up, and kept at least 8 years | P0 |

## 10. Permits management
Permits are kept deliberately light: the founders said the client's production is responsible for permits on shoot day, so the app is a checklist and a filing cabinet, not an approval workflow. Its job is to make sure the studio has asked, knows the status, and holds a copy.
How it works. When a booking is Confirmed, a permit checklist appears on it, pre-filled from the shoot type. For each line staff record whether the permit is needed, who is responsible (Client by default), its status, and attach the document once received.

| Field | Values |
| --- | --- |
| Permit type | Shooting permission (BMC or police, where any part of the shoot is outside the studio); Model release forms; Usage rights and music or content licences; Alcohol or props permit; Other |
| Needed | Yes, No, To be confirmed |
| Responsible | Client (default) or Studio |
| Status | Not required, Pending, Requested, Received, Rejected, Expired |
| Details | Reference number, valid-till date, note, uploaded copy |
The founders can add or rename permit types in Settings and choose which appear by default for each shoot type.
Reminders. Two days before a shoot, any permit marked Needed but not Received raises an amber mark on the booking and an email to the founders. Each booking also shows one line, "Permits: client responsible, 2 of 3 received".
Link to the contract. The default contract templates carry a clause that the production holds all required permits (Section 9), so the checklist and the contract say the same thing.
Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| PM-01 | Permit type list, editable in Settings, with defaults per shoot type | P0 |
| PM-02 | Checklist attached to each booking with the fields above | P0 |
| PM-03 | Upload and view permit copies (PDF or image, up to 10 MB) | P0 |
| PM-04 | Alert to founders 48 hours before a shoot if a Needed permit is not Received | P0 |
| PM-05 | Permit summary line on the booking row and shoot sheet | P0 |
| PM-06 | Report of pending permits for the coming 7 days | P1 |

## 11 and 12. Fixed assets and maintenance
The Asset Register is the studio's inventory of things it owns, and Maintenance is the repair diary that hangs off it; a repair cost flows into Accounts so it is entered once. Think of the register as the studio's contents list for an insurance claim, and each ticket as a page in that item's medical history.
Asset Register: seeded from the founders' list of 28 lines

| Category | Items |
| --- | --- |
| Lighting and modifiers | 19 light fixtures; 4 lamps; 7 photo and video lights; 6 stands; 6 modifiers |
| Set construction | Wall ply for Living Room, Cyclorama and Foyer sets; stairs; apple boxes; 2 moving walls |
| Furniture | Living room sofa; 2 podcast chairs; TV cabinet or bed; 4 chairs; foyer table; 2 vanity tables; 2 side tables; vanity mirror; 1 storage cabinet; storage rack |
| Kitchen | Kitchen cabinets; kitchen island; stove; oven; refrigerator |
| Appliances and utilities | 5 ACs; TV; water dispenser |
High-value or serviced items (each AC, refrigerator, oven, TV, each light) are tracked one by one so each has its own history. Low-value items (chairs, apple boxes) are tracked as a group with a quantity.
Asset fields. Asset tag (UCS-AST-0001), name, category, quantity, location or set, purchase date, purchase value, vendor, purchase bill copy, warranty end, serial number, condition (New, Good, Fair, Needs repair, Out of service, Disposed), photo, next service due, notes.
Depreciation. The founders left this question blank [D13]. At launch the register keeps purchase value, date and condition only. A simple straight-line book-value view is P1, and the CA keeps the official tax depreciation schedule; the register exports to Excel for that.
Link to bookings. The booking form's equipment list is drawn from the register. An item marked Out of service shows a warning when selected.

| ID | Asset requirement | Priority |
| --- | --- | --- |
| AS-01 | Add, edit, deactivate assets; never delete | P0 |
| AS-02 | Seed the register from the 28-line list (Section 11 table) | P0 |
| AS-03 | Individual or group tracking per item, with quantity for groups | P0 |
| AS-04 | Attach photo and purchase bill; warranty-end reminder 30 days ahead | P0 |
| AS-05 | Search and filter by category, location, condition | P0 |
| AS-06 | Export register to Excel | P0 |
| AS-07 | Printable QR label per asset; scanning opens the asset and a Report Fault button | P1 |
Maintenance workflow (the founders' statuses)
- Reported: any staff member raises a ticket with a title, description, photos, linked asset (optional) and priority: Low, Normal, Urgent, or Blocks Studio.
- Assigned: a Manager picks an external vendor from the Vendor list (name, trade, phone, email, GSTIN) and an expected date.
- In Progress: vendor is working; cost estimate can be noted.
- Resolved: vendor reports the work is done.
- Closed: a Manager checks the work, records the final cost and uploads the bill. This creates a pre-filled expense in Accounts, marked for Accounts staff to confirm.
A ticket's trigger is recorded as Staff report, Breakdown, Scheduled service, or Damage during a booking. A Blocks Studio ticket offers to create a calendar block for the repair period, and warns if bookings already fall inside it.

| ID | Maintenance requirement | Priority |
| --- | --- | --- |
| MT-01 | Ticket with fields above and numbering MT-2026-0001 | P0 |
| MT-02 | Five statuses exactly as listed, with who and when recorded at every change | P0 |
| MT-03 | Vendor list with trade and contact details | P0 |
| MT-04 | Cost estimate and final cost; bill upload | P0 |
| MT-05 | On Close, create a pre-filled expense for Accounts to confirm | P0 |
| MT-06 | Blocks Studio priority offers a calendar block and lists clashing bookings | P0 |
| MT-07 | Asset detail page shows its full repair history and total repair spend | P0 |
| MT-08 | Service interval per asset (for example AC every 3 months) with reminders, then auto-created Scheduled tickets | P1 |

## 13. Billing and GST invoicing
Every booking produces a short chain of numbered GST documents, each issued only after a founder approves it: an advance invoice when the booking is confirmed, an advance receipt when the money arrives, and a final tax invoice after the shoot. The chain is proposed because GST on a service is owed when money is received or a tax invoice is issued, so a proforma first means the studio never owes tax on an advance that does not arrive. The CA must confirm this design [D11].
Documents

| Document | Created when | Legal nature | Series example |
| --- | --- | --- | --- |
| Advance Invoice (Proforma) | Booking Confirmed | A payment request, not a tax invoice | PF/26-27/0001 |
| Advance Receipt (Receipt Voucher) | Advance payment is recorded | GST document under Rule 50, shows the GST in the advance | RV/26-27/0001 |
| Final Tax Invoice | Shoot Completed | Tax invoice under Rule 46 for the full actual value, with the advance adjusted | UCS/26-27/0001 |
| Credit Note | A Final Tax Invoice must be reduced | Section 34 of the CGST Act | CN/26-27/0001 |
| Refund Voucher | Advance returned and no supply made | Rule 51 | RF/26-27/0001 |
The alternative [D11] is two tax invoices, one for the advance and one for the balance. It has fewer documents but makes GST due as soon as the advance invoice is issued, paid or not. The document engine supports both, so the CA's choice is a setting, not a rebuild.
Numbering (GST Rule 46 allows a consecutive serial of up to 16 characters, letters, digits, hyphen and slash, unique within a financial year)
- Format PREFIX/YY-YY/NNNN, for example UCS/26-27/0001, which is 14 characters. Each document type has its own series; each restarts on 1 April.
- A number is given only at the moment a founder approves, never to a draft, so discarded drafts leave no gaps.
- The counter is locked inside the database while a number is taken, so two founders approving at the same instant cannot receive the same number.
- An issued document is frozen. A mistake is fixed by a credit note and a new invoice; the wrong one stays visible as Cancelled and its number is never reused.
What every invoice shows (from Rule 46)
- Studio legal name, address, GSTIN, PAN; invoice number and date.
- Client name, address and GSTIN if registered; for an unregistered client with a taxable value of Rs 50,000 or more, name, address, state and state code.
- SAC code, description of service (studio hire, date and time, shoot type), total value, discount, taxable value.
- Rate and amount of CGST and SGST, or IGST; place of supply; "Reverse charge: No".
- Booking number, PAN, bank details for payment, payment terms, amount in words, round-off to the nearest rupee, authorised signatory, "Original for Recipient".
- Reserved space for an IRN and QR code (P1, below).
Tax split. 18% is charged as CGST 9% plus SGST 9% when the place of supply is Maharashtra, otherwise as IGST 18%. Default: use the state in the client's GSTIN, or Maharashtra if none. Hiring a studio may be treated as a service tied to a building, in which case the place of supply is always the studio's state; the CA decides [D6]. The rule is a setting.
How amounts are worked out (illustration only; not real rates)

| Line | Advance stage (estimate) | Final stage (actual) |
| --- | --- | --- |
| Package charge | Rs 40,000 | Rs 40,000 |
| Add-ons | Rs 5,000 | Rs 5,000 |
| Discount (10% of package) | minus Rs 4,000 | minus Rs 4,000 |
| Overtime | none | Rs 6,000 |
| Taxable value | Rs 41,000 | Rs 47,000 |
| GST at 18% | Rs 7,380 | Rs 8,460 |
| Total | Rs 48,380 | Rs 55,460 |
| Advance payable or received (50% of the estimate) | Rs 24,190 (taxable Rs 20,500 plus GST Rs 3,690) | minus Rs 24,190 |
| Balance due |  | Rs 31,270 |
Approval. A draft is created automatically at each stage. Studio Manager or Accounts staff may edit its lines (for example waive overtime), and every changed line needs a reason. Approve and Send is a founder-only button: it assigns the number, freezes the document, builds the PDF and emails it to the booking's client address with the founders copied. The app records delivered, bounced or opened, and allows Resend.
Cancellations. After cancellation the cancellation policy [D10] decides what is refunded. A Refund Voucher covers the returned part; a fee the studio keeps is invoiced as a normal tax invoice.
E-invoicing. A registered person whose aggregate turnover under the same PAN has exceeded Rs 5 crore in any year since 2017-18 must report B2B invoices to the government's Invoice Registration Portal and print the resulting IRN and QR code. A new studio is unlikely to be there, but the founders must check the turnover of everything under the same PAN. The data model reserves IRN, QR and acknowledgement fields so this can be added as P1 without rework.
Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| BL-01 | Five document types with separate gap-free series as above | P0 |
| BL-02 | Numbers assigned inside a locked database transaction at approval only | P0 |
| BL-03 | Issued documents are immutable; corrections through credit note or a new invoice | P0 |
| BL-04 | Draft advance invoice auto-created at Confirmed; amount is 50% of the estimated total | P0 |
| BL-05 | Advance receipt drafted automatically when an advance payment is recorded | P0 |
| BL-06 | Draft final invoice auto-created at Shoot Completed: package, discount, add-ons, overtime from the timer, extras, less advance | P0 |
| BL-07 | Founder-only Approve and Send; email with PDF; delivery status tracked; resend | P0 |
| BL-08 | Tax split rule as a setting; GST rate and SAC taken from Settings | P0 |
| BL-09 | Money stored as whole paise (integers) and rounded to the rupee only on the invoice total | P0 |
| BL-10 | Rate Card snapshot on the booking drives the amounts, so a later rate change never alters them | P0 |
| BL-11 | Credit note and refund voucher screens | P0 |
| BL-12 | Outstanding invoices list with age in days and client contact | P0 |
| BL-13 | Reserved IRN, QR and acknowledgement fields; e-invoice reporting to the government portal | P1 |
| BL-14 | Alternative flow of two tax invoices selectable in Settings | P1 |
Sources: CGST Rule 46, tax invoice contents; e-invoicing turnover limit, checked to July 2026. Rules 50 and 51 and Section 34 are cited from the CGST Act and Rules; the CA confirms all of this before launch.

## 14. Payments and Accounts
Staff record every rupee received and spent by hand, and the app turns those entries into outstanding balances and a simple monthly profit and loss (P&L) the founders can hand to the CA. There is no payment gateway and no full double-entry bookkeeping, as the founders requested.
Recording a payment

| Field | Rule |
| --- | --- |
| Against | An advance invoice or a final invoice of a booking |
| Amount received | Rupees; a warning appears if it exceeds what is due |
| Date | Defaults to today; a future date is refused |
| Mode | Cash, UPI, Bank transfer, Card, Cheque |
| Reference | UPI or bank reference, or cheque number, bank and date. For cards only the last four digits and approval code; full card numbers are never stored |
| Tax deducted by client (TDS) | Optional amount; many company clients pay net of TDS, so cash plus TDS together settle the invoice |
| Proof | Optional screenshot or photo |
- Cash limit. The Income-tax Act bars accepting Rs 2 lakh or more in cash from one person in a day, for one transaction, or for one event. The app warns at Rs 2,00,000 and blocks it without a Super Admin override.
- Cheques move through Received, Deposited, then Cleared or Bounced. A bounce reverses the payment, reopens the invoice and alerts the founders.
- Corrections. A payment is never deleted or overwritten. Accounts staff correct it by reversing and re-entering it, which stays visible in the history.
- Settling. When cash plus TDS equals the amount due, the invoice shows Paid; when every invoice of a booking is Paid, the booking moves to Payment Completed.
Accounts: what it shows
- Revenue in two views side by side. Invoiced is the taxable value of issued tax invoices, excluding GST, like orders promised. Received is the money actually collected, like the cash in the drawer.
- Expenses entered by founders or staff: date, category, payee, amount, GST paid (optional), payment mode, who paid, bill upload, and a link to a maintenance ticket if it came from a repair. Accounts staff confirm each entry.
- Simple P&L by month, quarter or financial year: revenue minus expenses, with a chart. Capital purchases, such as new lights, are flagged as capital, shown separately and offered to the Asset Register instead of hitting the monthly profit.
- GST summary of GST collected against GST paid on expenses, as an estimate for the CA.
- Reports and export to Excel or PDF: P&L, revenue by client and by shoot type, an ageing list of unpaid invoices (0 to 7, 8 to 30, 31 to 60, over 60 days), a GST sales register (invoice-wise taxable value, CGST, SGST, IGST) and an expense register.
Expense categories (editable). Electricity, water, internet and phone, repairs and maintenance, housekeeping, consumables, props and backdrops, marketing and ads, software and subscriptions, professional fees, insurance, bank charges, travel, miscellaneous. Rent is included if the studio pays any.
Out of scope. Payroll: the founders manage staff salaries separately. Because a P&L without salaries overstates profit, the app offers one optional "Payroll total" expense line per month that Accounts can fill in [D12]. No balance sheet, journal entries, or Tally sync (a Tally export is P2).
Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| PY-01 | Payment entry with the fields above, five modes, TDS field, proof upload | P0 |
| PY-02 | Payments cannot be deleted; corrections by reversal | P0 |
| PY-03 | Cash warning and block at Rs 2,00,000 per client per day or event | P0 |
| PY-04 | Cheque status tracking with bounce handling | P0 |
| PY-05 | Invoice and booking payment status update automatically | P0 |
| AC-01 | Expense entry with categories, bill upload, optional GST, capital flag | P0 |
| AC-02 | Accounts staff confirm expenses; unconfirmed entries are marked in reports | P0 |
| AC-03 | Monthly P&L with invoiced and received views, exportable | P0 |
| AC-04 | Ageing list of unpaid invoices | P0 |
| AC-05 | GST sales register and expense register exports for the CA | P0 |
| AC-06 | Maintenance closure creates a pre-filled expense (Section 11 and 12) | P0 |
| AC-07 | Month close: after Accounts closes a month, entries dated in it are locked; only a Super Admin can reopen it, with a reason | P1 |
| AC-08 | TDS receivable list with a flag for certificate received | P1 |

## 15. Notifications, dashboards and reports
Alerts go to the founders by email and SMS as the founders asked; SMS is kept for the few events that cannot wait, and everything else arrives by email or as a morning digest. All staff also see an in-app bell. Clients receive only documents (invoices, contracts) after a person approves them, never automatic alerts.
Alert rules

| Event | Email | SMS | Bell |
| --- | --- | --- | --- |
| New booking created; booking confirmed | Yes | No | Yes |
| Booking edited (time or amount) | Yes | No | Yes |
| Booking cancelled | Yes | Yes | Yes |
| Tentative hold expiring in 12 hours | Yes | Yes | Yes |
| Draft invoice or receipt waiting for approval | Yes | No | Yes |
| Payment recorded | Yes | No | Yes |
| Cheque bounced | Yes | Yes | Yes |
| Shoot 30 minutes over, timer not stopped, or overrun into the next booking | Yes | Yes | Yes |
| Contract unsigned 24 hours before shoot | Yes | No | Yes |
| Permit not received 48 hours before shoot | Yes | No | Yes |
| Repair ticket marked Blocks Studio | Yes | Yes | Yes |
| Backup failed | Yes | Yes | No |
| New admin user created; repeated failed logins on an account | Yes | No | No |
Morning digest. At 7:30 AM each founder receives one email: today's shoots, the next three days, invoices to approve, holds expiring, overdue follow-ups, pending permits and open repairs. Lead follow-ups due appear to the assigned staff member in the bell.
SMS in India needs registration first. Telecom rules (TRAI DLT) require the studio to register as a sender, register a sender name, and get every SMS text template approved before any message is delivered. This takes days to weeks, so it starts in week one, in parallel with the build [D17].
Reports

| Report | Main audience | Priority |
| --- | --- | --- |
| Bookings: hours booked against hours available, by shoot type, by client, repeat versus new | Founders, Manager | P0 |
| Profit and loss, revenue, ageing of unpaid invoices, GST register | Founders, Accounts | P0 |
| Leads funnel by source | Founders | P1 |
| Repair spend by asset and by vendor | Founders, Manager | P1 |
| Pending permits and unsigned contracts, next 7 days | Manager | P1 |
| Audit log search by user, record and date | Super Admin | P0 |
Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| NT-01 | In-app notification bell for every user, with read and unread | P0 |
| NT-02 | Email alerts to founders per the table, sent through a transactional email service from the studio's own domain | P0 |
| NT-03 | SMS alerts to founders for the urgent events, through a DLT-registered provider | P0 |
| NT-04 | Morning digest email at 7:30 AM India time | P0 |
| NT-05 | Each founder can switch email categories on or off; urgent SMS stays on | P1 |
| NT-06 | Every message sent is logged (to whom, when, delivered or failed) and failures are retried | P0 |
| NT-07 | Reports in the table, each exportable to Excel or PDF | P0 |

## 16. Authentication and user management
Staff sign in with a custom User ID and password, only Super Admins create accounts, and nobody can register themselves. Under the hood each person has a real email address, because that is what makes safe password reset possible.
Design in plain words. The hosted login service (Supabase Auth) identifies people by email. To offer custom User IDs such as "founder.a" or "frontdesk1", the app keeps the User ID in a profile record. When someone types their User ID, a small server function finds the matching email, signs them in, and returns only success or a generic failure. The browser never sees the email lookup. Think of a hotel: guests ask for "Room 204" (User ID), and the front desk (server function) knows the guest name behind it without announcing it to the lobby.
Screens
- Login. User ID, password with show and hide, Forgot password link. Failure always says "User ID or password is incorrect", never which one.
- Forgot password. Enter User ID. The screen always answers "If this ID exists, an email has been sent". The email link works once and expires in 30 minutes.
- Set new password. Reached from the email link or on a first login with a temporary password; shows the password rules as the person types.
- User management (Super Admin only). List of users with role, status and last login. Add user (User ID, name, email, mobile, role). Edit role. Deactivate or reactivate. Send reset link or set a temporary password that must be changed at first login. Sign out everywhere. Unlock a locked account. There is no delete.
- My profile. Change own password, set up the authenticator app, see recent sign-ins.
Rules

| Topic | Rule |
| --- | --- |
| User ID | 4 to 20 characters: lowercase letters, digits, dot, underscore; unique; fixed after creation except by Super Admin |
| Email | Every user has their own email; shared mailboxes are not allowed, so each action stays attributable |
| Password | At least 12 characters; common or known-breached passwords refused; no forced periodic change; never shown or emailed |
| Lockout | 5 wrong attempts locks the ID for 15 minutes; repeated lockouts alert the founders |
| Sessions | Signed out after 30 minutes idle and 12 hours in all; no "remember me" |
| Two-step login | Authenticator-app code (TOTP) required for Super Admin and Accounts users |
| Last admin | The last active Super Admin can neither be deactivated nor demoted; at least two founders hold the role |
Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| AU-10 | Login by User ID and password via a server function, with identical error for every failure | P0 |
| AU-11 | Self-service reset by User ID and emailed one-time link (30 minutes) | P0 |
| AU-12 | Super Admin user-management screen with the actions above | P0 |
| AU-13 | Password rules, lockout, session timeouts as in the table | P0 |
| AU-14 | Authenticator-app two-step login, mandatory for Super Admin and Accounts | P0 |
| AU-15 | Temporary password forces a change at first login | P0 |
| AU-16 | Every login, failure, reset, role change and deactivation is written to the audit log | P0 |
| AU-17 | Two-step login extended to Studio Manager and Front Desk | P1 |

## 17. Tech stack and hosting strategy
Build one Next.js web app, host it on Vercel Pro with its servers pinned to Mumbai, and keep all data in a paid Supabase Pro project in Mumbai, with backups copied to a second provider. Everything in the stack is mainstream, well documented and well supported by Claude Code, which matters more than novelty for a business that must run every day.
Hosting options compared

| Criterion | Vercel (recommended) | Netlify | Hostinger |
| --- | --- | --- | --- |
| Fit with Next.js | Made by the same company; smoothest path | Works through an adapter | Runs Node apps, but you manage the server |
| Plan usable for a business | Pro, USD 20 a month; the free Hobby plan forbids commercial use | Pro, USD 20 a month with unlimited members | Shared or VPS hosting, low monthly fee |
| Mumbai servers | Yes (region bom1); default is Washington, so it must be set | Confirm at signup | Depends on the data centre chosen |
| Effort on the founders | Deploys itself from GitHub; instant rollback | Same | You patch, secure, back up and scale the server |
| Verdict | Use this | Acceptable alternative; do not run both | Not recommended |
Analogy: Vercel and Netlify are like renting a serviced office where reception, power and security are handled; Hostinger is like renting an empty floor and hiring your own facilities team.
Stack, layer by layer

| Layer | Choice | Why, in plain words |
| --- | --- | --- |
| Language | TypeScript | Catches many mistakes before the app runs, like a spell-checker for code |
| Web framework | Next.js with React | Screens and server logic in one project |
| Look and feel | Tailwind CSS and shadcn/ui components | Ready, accessible building blocks that Claude Design output maps onto |
| Forms and checks | React Hook Form and Zod | The same validation rules on screen and on the server |
| Database | Supabase Postgres | A proven database that can enforce rules such as "no overlapping bookings" itself |
| Login | Supabase Auth with authenticator-app two-step | Hardened password handling without writing it ourselves |
| Files | Supabase Storage, private buckets | Contracts, permits, bills and PDFs behind access rules |
| PDFs | react-pdf on the server | Invoices and contracts generated as exact, frozen PDFs |
| Email | Resend on the studio's own domain | Simple sending with delivery tracking; free tier expected to cover launch volume |
| SMS | MSG91 or similar DLT-registered provider | Indian telecom rules require registered senders and templates |
| Scheduled jobs | Vercel Cron | Hold expiry, overrun checks, morning digest |
| Backups | GitHub Actions to Backblaze B2 or similar | A different company from the one holding the live data |
| Quality checks | Vitest, Playwright, database tests, GitHub Actions | Every change is tested automatically before it goes live |
| Monitoring | Sentry for errors, an uptime monitor with SMS to founders | Founders learn of a problem before a client does |
Architecture
The browser only talks to the Next.js app. The app talks to Supabase using the signed-in user's identity, so the database's own access rules apply on every request. The powerful "service" key never leaves the server.
Environments. Local (on the developer's machine), Staging (a separate free Supabase project plus Vercel preview links, with fake data only) and Production. Real client data never enters Local or Staging. Code lives in a private GitHub repository; the main branch is protected and deploys only after tests pass. Database changes are written as versioned migration files, never edited by hand in production.
Domain and DNS. Use a subdomain such as app.yourstudio.in for the app, leaving the main domain free for a marketing site. DNS on Cloudflare (free) or the registrar, with DNSSEC on. Email records (SPF, DKIM, DMARC) are added so invoices land in inboxes instead of spam.
Monthly cost estimate (USD, approximate; confirm at signup)

| Item | Cost |
| --- | --- |
| Vercel Pro | 20 |
| Supabase Pro (includes daily backups for 7 days) | 25 |
| Email, error tracking, uptime monitor | 0 at launch volume |
| Backup storage | Under 5 |
| SMS | Pay per message; a few founder alerts a month |
| Optional: Supabase point-in-time recovery [D16] | 100 |
| Expected total, without point-in-time recovery | About 45 to 50 |
The Supabase Free plan is not an option for production: it has no backups and pauses a project after a week of inactivity.
Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| TS-01 | Vercel Pro with function region set to Mumbai (bom1), Supabase Pro project in Mumbai | P0 |
| TS-02 | Three separate environments with separate keys and databases | P0 |
| TS-03 | Database schema managed only through versioned migration files in the repository | P0 |
| TS-04 | Automated tests must pass before any production deployment | P0 |
| TS-05 | Error tracking and an uptime check on the login page with alerts to founders | P0 |
| TS-06 | Domain, hosting, database and GitHub accounts owned by the company, with at least two founders as owners [D18] | P0 |
Sources: Vercel regions, Vercel Hobby limits, Supabase pricing, Netlify pricing.

## 18. Data model overview
About 35 tables in seven groups, with the most important business rules written into the database itself so no screen or bug can bypass them. This is the overview; Claude Code writes the exact schema from it in the first build milestone (Section 23).
How the main records connect
Tables by group

| Group | Tables |
| --- | --- |
| Setup | profiles (users), studio_settings, sets, rate_cards, rate_card_items, addon_catalog, discount_templates, permit_types, expense_categories, number_series |
| Sales | leads, lead_activities, clients, client_contacts |
| Studio time | bookings (also holds calendar blocks), booking_sets, booking_addons, booking_status_history, booking_time_events (timer start, stop, corrections), booking_permits |
| Paperwork | contract_templates, contract_template_versions, clause_library, contracts |
| Money | invoices, invoice_lines, payments, expenses |
| Studio assets | asset_categories, assets, vendors, maintenance_tickets, ticket_events |
| Platform | documents (file records), notifications, message_log, audit_log |
Conventions
- Every table has a UUID id, created and updated time, and who created or changed it. Times are stored in UTC and shown in India Standard Time.
- Money is stored as whole paise in integer columns; there are no decimal or floating-point amounts.
- Statuses are fixed lists (enums), so an invalid status cannot be saved.
- Records that matter are soft-deleted (marked, never removed); financial records cannot be deleted at all.
- Every table has Row Level Security switched on, with policies written per role (Section 20).
Rules the database enforces itself

| Rule | How |
| --- | --- |
| No two bookings or blocks overlap, and a 60-minute gap follows each | A calendar block is a booking row of type block with no client. Each row has a generated time range from start to end plus the gap, and an exclusion constraint forbids overlaps among active rows |
| Invoice numbers have no gaps or repeats | A number is drawn from number_series inside the approval transaction with the counter row locked; a unique constraint on document type, financial year and number backs it up |
| Issued invoices never change | A trigger rejects updates and deletes on an issued invoice and its lines, except delivery-status fields |
| Payments are never deleted | Delete is refused; a reversal is a new row pointing to the original |
| Every change is recorded | Triggers write old and new values to audit_log, which nobody, including the app, can edit or delete |
| Valid tax identity | Check constraints on PAN and GSTIN format; GSTIN characters 3 to 12 must equal the PAN |
| A booking's price cannot drift | The rate snapshot is copied onto the booking when it is created |
Key columns worth naming
- bookings: booking_no, record_type (booking or block), client_id, status, slot_start, slot_end, call_minutes, buffer_minutes, shoot_type, green_room, electricity_required, brief (structured notes), rate_snapshot, discount, estimated_total, actual_start, actual_end.
- invoices: doc_type (proforma, receipt_voucher, tax_invoice, credit_note, refund_voucher), booking_id, number (empty until approved), financial_year, status (draft, pending_approval, issued, cancelled), client name, address, GSTIN and state copied at issue, place_of_supply, sac, taxable, cgst, sgst, igst, round_off, total, related_invoice_id, pdf_path, email_status, and empty IRN, QR and acknowledgement columns for later.
- payments: invoice_id, amount, tds_amount, mode, reference, received_on, cheque_status, reversed_of_id, proof_document_id.
Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| DM-01 | Schema created from migration files with the conventions and rules above | P0 |
| DM-02 | Automated database tests prove each rule in the enforcement table (for example, two simultaneous overlapping bookings: exactly one succeeds) | P0 |
| DM-03 | Seed data: 8 sets, 28 asset lines, permit types, expense categories, discount templates, clause library starters | P0 |
| DM-04 | Client snapshot on issued invoices, so later edits to a client never alter an old invoice | P0 |
| DM-05 | Retention: financial and contract records kept at least 8 years; never purged automatically | P0 |

## 19. APIs and integrations
The app needs only two outside services to launch, email and SMS, plus a backup destination; everything else is deliberately left out. An API (application programming interface) is simply a doorway one program uses to ask another for something, like a waiter carrying orders between the dining room and the kitchen.
Internal APIs (used only by the app's own screens; there is no public API)

| Module | Main operations | Who may call |
| --- | --- | --- |
| Auth | Login, logout, forgot password, set password; user create, edit, deactivate, reset | Login open to all; user admin Super Admin only |
| Bookings | List by date range; check availability; create; edit; confirm; cancel; timer end; timer correction | By role (Section 4) |
| Leads and clients | Create, edit, search; convert lead to booking | Front Desk and above |
| Invoices | Generate drafts; edit draft lines; approve and send (founder only); resend; credit note; refund voucher | Manager, Accounts; approval by founders |
| Payments and expenses | Record payment; reverse payment; enter, confirm expense | Front Desk records; Accounts corrects |
| Contracts and permits | Generate contract; upload signed copy; update permit status | Front Desk and above |
| Assets and maintenance | Asset CRUD; ticket create and status change; vendor list | Manager and above; Front Desk can report |
| Reports | P&L, revenue, ageing, GST register, utilisation, exports | Accounts, founders |
| Files | Upload; short-lived download link | Any signed-in user, by record access |
| Scheduled jobs | Hold expiry, overrun and forgotten-timer checks, reminders, morning digest | Called only by the scheduler, with a secret |
Standards for every operation
- Inputs are validated on the server with the same rules as on screen; the database re-checks the important ones.
- Actions that must not happen twice, such as Approve and Send or Record Payment, carry a one-time key, so a double click or a retry creates one result.
- Errors come back in one consistent shape with a plain-language message the screen can show.
- List calls are paged and filtered on the server.
- Login and password-reset calls are rate limited.
External services

| Service | Purpose | Priority | Notes |
| --- | --- | --- | --- |
| Email (Resend or similar) | Invoices, contracts, alerts, morning digest | P0 | Sent from the studio's domain; delivery and bounce events come back by signed webhook into the message log |
| SMS (MSG91 or similar) | Urgent founder alerts | P0 | DLT registration needed first [D17] |
| Backup storage (Backblaze B2 or similar, S3-compatible) | Encrypted database dumps and file copies | P0 | Different company from the live data |
| Error tracking and uptime monitoring | Early warning | P0 | Alerts to founders |
| GSTIN lookup through a GST Suvidha Provider | Fill client legal name and address from a GSTIN | P1 | Paid per call; format and check-digit validation is the free P0 alternative |
| E-invoice reporting through a GST Suvidha Provider | IRN and QR on B2B invoices | P1 | Only if the turnover threshold applies (Section 13) |
| WhatsApp Business | Client messaging | P2 | Not requested; needs Meta approval and template fees |
Deliberately not integrated: payment gateway such as Razorpay (payments are recorded by hand), Tally or Zoho Books (export files instead), public booking website, client portal.
Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| API-01 | All internal operations are server-side, validated, permission-checked and logged | P0 |
| API-02 | Approve and Send, Record Payment and Confirm Booking are safe to retry (one-time keys) | P0 |
| API-03 | Each outside service sits behind a small adapter, so a provider can be replaced by changing one file | P0 |
| API-04 | Outside webhooks are accepted only with a valid signature | P0 |
| API-05 | Scheduled-job endpoints reject calls without the secret | P0 |
| API-06 | Failed emails and SMS are retried and shown in the message log | P0 |

## 20. Security architecture
Security is built in layers, so that if one lock fails the next still holds; the most valuable assets protected are client identity data (PAN, GSTIN, addresses), financial records, and the integrity of invoices and payments. Think of a bank branch: a guard at the door, a locked vault, cameras, and a rule that two people must sign for big withdrawals.
Layers of defence

| Layer | Controls |
| --- | --- |
| People and accounts | Unique User ID for everyone, no shared logins; least-privilege roles; authenticator-app two-step for Super Admin and Accounts; same-day deactivation when someone leaves; two-step login also on GitHub, Vercel, Supabase, the domain registrar and company email |
| Web edge | HTTPS only with HSTS; TLS 1.2 or higher; security headers (content security policy, frame denial, referrer and permissions policies); Vercel firewall and rate limiting; DNSSEC; only one public hostname |
| Application | Every operation is permission-checked on the server; all inputs validated with Zod; no hand-built SQL; cross-site request protection on every state-changing call; uploads limited to PDF, JPG and PNG up to 10 MB, renamed and scanned by type; PDFs built from data, never from raw user HTML; generic error messages; dependency scanning and a locked package list |
| Data | Row Level Security on every table by role; PAN masked by default; private file buckets with 60-second download links; encryption at rest and in transit; the powerful service key lives only in the server's encrypted environment variables and is different in each environment |
| Audit and detection | Append-only audit log written by the database; login history; alerts to founders for repeated failed logins, new admin, role change, bulk export or unusual invoice approval; error tracking; logs kept at least one year |
| Recovery | Layered backups and a tested restore drill (Section 21) |
| Governance | At least two founders own every company account; recovery codes stored offline; shared infrastructure credentials in a company password vault; a vendor list with what data each vendor holds |
Privacy law. The Digital Personal Data Protection Act, 2023 applies to the studio as it does to any business holding people's contact details. Its Rules were notified in November 2025 and the main duties, including reasonable security safeguards and breach reporting, take effect 18 months later, around 13 May 2027. The design already meets the listed safeguards: encryption or masking, access control, logging and monitoring, backups, and one-year log retention. What remains is paperwork: a plain-language privacy notice in the contract template, a retention schedule (tax and contract records kept 8 years), and a written breach runbook (contain, assess, notify the Data Protection Board and affected people, and file a detailed report within 72 hours) [D14].
When something goes wrong: first move

| Situation | First move |
| --- | --- |
| Suspected stolen password or lost laptop | Super Admin deactivates the user and signs them out everywhere; reset password and two-step; review the audit log |
| Suspected leaked key | Rotate that key in the hosting dashboard, redeploy, review recent access |
| Wrong data shown to the wrong role | Take the affected screen offline through a feature switch; fix; add a test |
| Personal data breach | Follow the breach runbook; the founders decide on notification the same day |
| Hosting outage on a shoot day | Use the 6 AM emailed schedule and the printed shoot sheets (Section 21) |
Security testing before go-live. A role-by-role access test (each role can do only what Section 4 allows, proven by automated tests against the database), an OWASP Top 10 checklist review, a Claude Code security-review pass over the whole codebase, a dependency audit, and a restore drill. An independent penetration test is recommended before the app holds a large volume of client data.
Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| SEC-01 | Row Level Security on every table; automated tests prove each role's allowed and denied actions | P0 |
| SEC-02 | Service key and other secrets only in server-side encrypted environment variables; none in code, browser or logs | P0 |
| SEC-03 | Security headers, HTTPS only, HSTS | P0 |
| SEC-04 | Input validation on server for every operation; parameterised queries only | P0 |
| SEC-05 | File uploads restricted by type and size, stored privately, served by short-lived links | P0 |
| SEC-06 | Append-only audit log written by database triggers | P0 |
| SEC-07 | Alerts for repeated failed logins, new admin, role change, bulk export | P0 |
| SEC-08 | Logs retained at least one year | P0 |
| SEC-09 | Company-owned accounts with two-step login, at least two founder owners, offline recovery codes | P0 |
| SEC-10 | Privacy notice in contract template; retention schedule; breach runbook | P1 |
| SEC-11 | Independent penetration test | P1 |
| SEC-12 | Yearly security review and key rotation | P1 |
Sources: DPDP Rules 2025 commencement and safeguards, compliance timeline.Sources: DPDP Rules 2025 commencement and safeguards, compliance timeline.

## 21. Backup and data-protection strategy
No single mistake, bug, outage or attack can destroy the studio's records, because the data is protected by five independent layers and a restore is rehearsed every quarter. No system can promise literally zero loss, so the design sets two measurable targets instead.
- RPO (Recovery Point Objective): the most work you could lose. Like a diary: if you photocopy it every night, the worst case is losing one day of pages. Target: 6 hours at launch; a few minutes if point-in-time recovery is bought [D16].
- RTO (Recovery Time Objective): how long it takes to get a working copy back. Target: 4 hours for a full restore; under 1 hour to undo a single wrong record from the audit history.
What could go wrong, and what stops it

| Risk | Protection |
| --- | --- |
| A person deletes or overwrites the wrong thing | Nothing important is truly deleted (soft delete); the audit log keeps every old value; issued invoices and payments cannot be changed or removed |
| A faulty update corrupts data | Changes are tested on Staging first; a fresh backup is taken automatically before every production database change |
| The database provider has an outage, or the account is lost or hacked | An independent copy, made every 6 hours, sits with a different company |
| An attacker or ransomware tries to delete the backups | Backup copies are locked so they cannot be deleted for their retention period, and the backup job can add files but not remove them |
| Uploaded files (contracts, permits, bills) vanish | Supabase's own backups cover the database, not the uploaded files, so files are copied separately and versioned |
| The hosting service is down on a shoot day | A 6 AM email carries the next 14 days of bookings as a PDF, and shoot sheets can be printed ahead |
| Founders lose access to an account | Company-owned accounts, two founder owners, recovery codes stored offline |
Backup schedule

| What | How often | Where | Kept for |
| --- | --- | --- | --- |
| Managed database backup (Supabase Pro) | Daily | Supabase | 7 days |
| Point-in-time recovery (optional, USD 100 a month) | Continuous | Supabase | 7 days |
| Independent database dump, encrypted | Every 6 hours; also before each production migration | Second provider, Mumbai region if offered, locked against deletion | 30 daily, 12 monthly, 8 year-end |
| Uploaded files, copied and versioned | Nightly | Same second provider | Deleted files kept 90 days |
| Records pack: PDFs and spreadsheets of bookings, clients, invoices, payments, expenses | Monthly | Founders' shared drive, two owners | 8 years or more |
| Next 14 days schedule PDF | Daily 6 AM | Founders' email | 30 days |
| Code and settings | Every change | GitHub | Permanent |
How the independent copy is made safe. A read-only database role feeds a scheduled GitHub Actions job. The dump is encrypted with a public key, and the matching private key is held offline by two founders, so even a compromised pipeline cannot read the backups. Each run reports to a heartbeat monitor; a missed run sends an SMS to the founders.
Restore drill, every quarter. Restore the latest dump into a scratch project, run a verification script (row counts per table, no gaps in invoice numbers, payment totals match invoices, no overlapping bookings), record how long it took, and store the result. A backup that has never been restored is only a hope.
Nightly integrity check. The app itself scans for gaps in invoice numbers, payments that do not match invoice totals, overlapping bookings, and file records with no file, and emails the founders if anything is off.
Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| BKP-01 | Supabase Pro with daily backups from day one; never run production on the Free plan | P0 |
| BKP-02 | Independent encrypted database dump every 6 hours and before each migration, to a second provider with deletion lock | P0 |
| BKP-03 | Nightly versioned copy of all uploaded files | P0 |
| BKP-04 | Private decryption key held offline by two founders | P0 |
| BKP-05 | Heartbeat monitoring on every backup job with SMS on failure | P0 |
| BKP-06 | Daily 6 AM schedule PDF emailed to founders | P0 |
| BKP-07 | Monthly records pack to the founders' shared drive | P1 |
| BKP-08 | Quarterly restore drill with a written result; restore runbook of one page | P0 |
| BKP-09 | Nightly integrity check with email alert | P1 |
| BKP-10 | Point-in-time recovery switched on when the founders approve the cost [D16] | P1 |

## 22. Non-functional requirements
The app is small in scale, so these targets are about being fast, clear and dependable for about 11 people, not about handling huge traffic. "Non-functional" means how well the app behaves, as opposed to what it does.

| Area | Requirement | How it is checked |
| --- | --- | --- |
| Speed | Home page and calendar load in under 2 seconds on broadband and 3 seconds on 4G; availability check answers in under 0.5 second; an invoice PDF builds in under 5 seconds | Timed in acceptance testing |
| Availability | Target 99.5% a month for the app. Hosted platforms carry no promise at these plan levels, so the continuity plan (Section 21) covers outages | Uptime monitor |
| Size | One studio, up to 11 users, about 5 to 10 bookings on a busy day, under 20,000 bookings in 5 years; well within the Supabase Pro allowances | Usage report each quarter |
| Devices | Latest two versions of Chrome, Edge and Safari. Desktop is primary for Front Desk and Accounts. Founders can do everything important on a phone: home, calendar, timer, approvals, payment view. Touch targets at least 44 pixels | Manual test on a laptop, a tablet and a 360-pixel phone |
| Accessibility | WCAG 2.1 level AA: colour contrast, keyboard use, visible focus, labelled fields | Automated scan plus manual check |
| Indian formats | Rupee amounts with lakh and crore grouping, for example Rs 1,23,456.00; dates as 24 Sep 2026; 12-hour times with AM or PM in India Standard Time; amount in words on invoices; English only at launch | Test cases |
| Ease of use | A trained front-desk person creates a booking in under 3 minutes; confirmation before any destructive action; errors in plain words; unsaved booking forms are kept as a draft | Timed walkthrough |
| Printing | Invoices, contracts and shoot sheets print cleanly on A4 | Print test |
| Testing | Pricing, tax, numbering and availability logic have complete unit tests; the seven critical journeys have automated end-to-end tests (Section 23) | Test report before each release |
| Maintainability | A README, a CLAUDE.md file that tells Claude Code the rules of the project, versioned migrations, and consistent code style enforced by tools | Review at each milestone |
| Data import | CSV import for clients and assets; existing bookings entered by hand or imported if a spreadsheet exists | P1 |
| Compliance | GST invoicing rules (Section 13), data-protection law (Section 20), cash-receipt limit (Section 14) | CA and legal review before go-live |
Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| NFR-01 | Meet the speed, device, accessibility and format targets above | P0 |
| NFR-02 | Automated tests for all money, tax, numbering and availability logic | P0 |
| NFR-03 | Server clock is the only time source for timers, holds and reminders | P0 |
| NFR-04 | Responsive layout with phone-first treatment of the home page, calendar, timer and approvals | P0 |
| NFR-05 | CSV import for clients and assets | P1 |

## 23. Release plan, build sequence and acceptance
The path to launch has nine steps, and the build itself is ten milestones (M0 to M9) ordered so that anything touching money is finished and reviewed early. Durations are estimates for a small team working with Claude Code and part-time founder input: about 10 to 14 weeks to go-live.
Path from today to a build-ready package

| Step | What happens | Output | Done when |
| --- | --- | --- | --- |
| 1. Close the decisions | Founders, CA and a lawyer answer the items in Section 24 | Decision log | Every D-item has an answer or an accepted default |
| 2. Approve this PRD | Founders read, comment, sign off version 1.0 | Frozen PRD; changes go through a change list | All three founders approve |
| 3. Design in Claude Design | Feed the Design Brief; create the design system, then the key screens as clickable prototypes | Design system plus about 25 screens | Front-desk staff walk through the prototype and founders approve |
| 4. Write the rules and test tables | Turn pricing, overtime, GST, numbering and cancellation rules into worked examples the CA signs | Golden test table | CA confirms every example |
| 5. Prepare the Claude Code package | Repository with the PRD, design exports, decision log, test table, CLAUDE.md, milestone plan and blank environment file | Build-ready repository | Claude Code can start M0 with no open questions |
| 6. Set up accounts and services (in parallel) | GitHub, Vercel, Supabase Pro in Mumbai, email domain records, SMS DLT registration, backup bucket, monitoring | Company-owned accounts | Each is owned by two founders with two-step login |
| 7. Build in milestones | Section below; each ends with a demo, tests and founder acceptance | Working app on Staging | All milestones accepted |
| 8. Acceptance testing and training | Seven journeys below run with real scenarios; staff trained; restore drill done; CA reviews sample invoices | Signed acceptance | No open serious defects |
| 9. Go-live and support | Two weeks running beside the old method, then cut over; 30 days of close support | Live studio app | Founders confirm cut-over |
Build milestones for Claude Code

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
Seven journeys that must pass before go-live
- Lead, then client, then Enquiry, Tentative and Confirmed booking.
- Two staff try to book overlapping times at once, and a slot closer than 60 minutes to another is refused.
- Confirmation creates the advance invoice; a founder approves it; the client receives the email; the advance is recorded; the receipt is issued.
- Shoot day: timer starts on time, runs into overtime, End Shoot records extras.
- Final invoice shows overtime and the advance adjusted; GST is correct; a payment with TDS settles it; the booking becomes Payment Completed.
- Cancellation after an advance: refund voucher or credit note follows the cancellation policy.
- Repair ticket from Reported to Closed creates an expense that appears in the month's P&L.
Using Claude Code well
- Start each milestone in plan mode and read the plan before any code is written.
- Write the tests for money, tax, numbering and availability first, from the golden test table, then let the code satisfy them.
- Review every database migration by hand; migrations run on Staging before Production.
- Claude Code never receives Production keys; it works against Local and Staging only.
- Keep CLAUDE.md current: it holds the project rules (integer paise, no hard deletes, Row Level Security on every table, server clock only, requirement IDs in commit messages).
- Ship in small pieces, each traced to requirement IDs from this PRD.
Go-live checklist
- All P0 requirements accepted; no open serious defect
- CA has approved the invoice, advance receipt and credit note layouts
- Lawyer has approved contract templates
- Two-step login active for Super Admin and Accounts users
- Restore drill passed within the 4-hour target
- SMS templates approved; test alert received by every founder
- Real Rate Card, add-ons, discounts and studio profile entered
- Staff trained; one-page guides printed for Front Desk and Accounts
- Old booking method kept read-only for 30 days after cut-over

## 24. Open decisions, assumptions and risks
Twenty-one decisions remain open, each with the default this PRD assumes so the build is never blocked; six of them (rates, tax treatment, advance document design, studio identity details, who approves invoices, and payment terms) must be answered before the billing milestone M5.
Decision register

| ID | Decision | Who answers | Default assumed here | Needed before |
| --- | --- | --- | --- | --- |
| D1 | Minimum slot: 2 hours (founders) or 3 hours (brief) | Founders | 3 hours, editable | M1 |
| D2 | Bookable hours: 24 hours or 7 AM to 10 PM | Founders | 24 hours, editable | M1 |
| D3 | Cyclorama Wall size: 14 x 15 ft or 15 x 13 ft | Founders | Not used in logic; needed for brochure and design copy | Design step |
| D4 | Rate Card: hourly, half-day, full-day rates for Stills and Video plus Stills; hours in a half-day and a full-day | Founders | None; blocks pricing tests | M1, latest M5 |
| D5 | Is the call-time hour billed and does it count toward the minimum slot | Founders | Yes to both | M2 |
| D6 | SAC code 998387 and the CGST plus SGST versus IGST rule | CA | SAC 998387; split by client's state | M5 |
| D7 | Overtime rounding and grace | Founders | 10 minutes free, then 30-minute blocks at half the hourly rate | M4 |
| D8 | Add-on prices: crew, electricity, backdrops, props | Founders | At actuals | M1 |
| D9 | Discount rules and percentages; retainer terms | Founders | Templates left blank; retainer is P1 | M1 |
| D10 | Cancellation, refund and no-show policy | Founders, lawyer | No automatic fee; Studio Manager decides each case with a typed reason | M2 |
| D11 | Advance documents: proforma plus receipt voucher plus final invoice, or two tax invoices | CA | Proforma, receipt voucher, final invoice | M5 |
| D12 | Optional monthly payroll total in the P&L | Founders | Included as an optional line | M7 |
| D13 | Depreciation tracking | CA | Not tracked at launch | M7 |
| D14 | Legal review: contract clauses, stamp duty, privacy notice, breach runbook | Lawyer | Founders' lawyer reviews templates | M6 |
| D15 | Studio legal name, GSTIN, PAN, address, bank account, signatory, logo | Founders | Placeholders | M5 |
| D16 | Point-in-time recovery at USD 100 a month, or 6-hourly dumps only | Founders | 6-hourly dumps; revisit after 3 months | Go-live |
| D17 | SMS provider and DLT registration (entity, sender name, templates) | Founder with provider | Start in week 1 | M8 |
| D18 | Who owns domain, GitHub, Vercel, Supabase, email and backup accounts | Founders | Company-owned, at least two founder owners | Step 6 |
| D19 | Who is "the studio owner" who approves invoices: any founder, or named ones | Founders | Any Super Admin | M5 |
| D20 | Payment terms on the final invoice and any late fee | Founders | Due on receipt; no late fee | M5 |
| D21 | Aggregate turnover under the studio's PAN for the e-invoicing test | CA | Below Rs 5 crore; e-invoicing is P1 | Go-live |
Assumptions
- One studio at one address; no second branch.
- The studio is under the regular GST scheme, not the composition scheme.
- All amounts are in rupees; English is the only language.
- The financial year runs 1 April to 31 March.
- The billed party is the client company (or the individual, for unregistered clients).
- Staff use company-controlled devices and their own User IDs.
- Shoots take place inside the studio; location shoots are out of scope.
Top risks

| Risk | Effect | Mitigation |
| --- | --- | --- |
| SMS registration takes weeks | Founder SMS alerts delayed at launch | Start in week 1; email alerts work meanwhile |
| Tax treatment differs from what is assumed | Invoice layouts and tax split need rework | CA reviews the golden test table early; the tax split and document flow are settings |
| Rates and policies not supplied in time | Pricing and cancellation cannot be tested | Ask for D4, D9, D10 first; the rate structure is built before the numbers arrive |
| Staff keep using chats and notebooks | Data in the app is incomplete | Two-week parallel run, training, founder reviews home page daily |
| Code quality from AI-assisted building | Hidden defects in money or booking logic | Tests first for critical rules, database-level rules, manual migration review, security review, restore drill |
| Vendor plan or price changes | Cost or feature surprises | Adapters for outside services; quarterly review of plans |

## 25. Glossary in plain language
Every uncommon or technical term used in this document, in alphabetical order.

| Term | Meaning |
| --- | --- |
| Advance invoice (proforma) | A request for the 50% advance sent at confirmation. It is a payment request, not yet a GST tax invoice |
| API | A doorway one program uses to ask another for something; like a waiter carrying orders between dining room and kitchen |
| Audit log | A tamper-proof diary of who changed what and when, with the old and new values |
| Calendar block | Time the studio is unavailable (repairs, holiday); it behaves like a booking with no client |
| Call time | Up to one hour before the shoot when the client gets the studio for set preparation |
| CGST, SGST, IGST | The three forms of GST. Central plus State GST (9% each) apply within Maharashtra; Integrated GST (18%) applies between states |
| Claude Code | Anthropic's coding assistant that will write the app from this PRD |
| Claude Design | Anthropic's design tool that will turn the Design Brief into screens and prototypes |
| CLAUDE.md | A file in the code project that tells Claude Code the project's permanent rules |
| Credit note | A document that reduces an invoice already issued, used to correct or cancel it |
| DLT | Indian telecom registration that every business must complete before it can send SMS |
| DPDP Act | India's Digital Personal Data Protection Act, 2023, the privacy law for personal data |
| Exclusion constraint | A database rule that refuses a new record if it overlaps an existing one; here, overlapping bookings |
| Golden test table | A sheet of worked examples with correct answers, signed by the CA, that the code must reproduce exactly |
| GSTIN | The 15-character GST registration number; its first two digits are the state code and characters 3 to 12 are the PAN |
| IRN and QR code | A unique reference and barcode issued by the government's Invoice Registration Portal for e-invoices |
| Migration | A saved, numbered instruction that changes the database structure, so every environment changes the same way |
| Next.js | The web framework the app is built with |
| One-time key (idempotency) | A label on an action so that repeating it, by double click or retry, has no second effect |
| PAN | Permanent Account Number issued by the income-tax department |
| Place of supply | The state where a service is treated as supplied; it decides CGST plus SGST versus IGST |
| Point-in-time recovery | Ability to rewind the database to any moment in the past few days, like rewinding a video |
| Receipt voucher | The GST document issued when an advance is received, showing the tax in that advance |
| Refund voucher | The GST document issued when an advance is returned and no service was supplied |
| RLS (Row Level Security) | Database rules that decide, row by row, what each role may see or change |
| RPO and RTO | Most data you could lose, and longest time to get running again (Section 21) |
| SAC | Service Accounting Code; the number that classifies a service on a GST invoice |
| Soft delete | Marking a record as removed while keeping it, like striking a line through an entry instead of tearing out the page |
| Staging | A full practice copy of the app with fake data, used to test changes before they reach the real one |
| Supabase | The service that holds the database, login and stored files |
| Tax invoice | The main GST invoice under Rule 46, issued for the full value of the service |
| TDS | Tax Deducted at Source; the part of a payment a client company withholds and pays to the tax department on the studio's behalf |
| TOTP | The six-digit code from an authenticator app used as the second step of login |
| Vercel | The service that runs the web app on the internet |
| Zod | A code library that checks every input against a written rule before it is accepted |