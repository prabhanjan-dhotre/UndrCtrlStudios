# UndrCtrl Studios

Booking, shoot-timer, billing and asset-management web app for a single photo/video studio in
Mumbai. Next.js + Supabase (project region `ap-south-1`) + Vercel. ~11 internal staff, no
client-facing login. Desktop (16"/13"), iPad 10–11", and 6–7" phones on Safari (iOS 27) and Chrome.

- **Rules of the build**: `CLAUDE.md` (money in integer paise, no hard deletes, RLS everywhere,
  server clock only, per-set no-overlap in the database, requirement IDs in every commit).
- **Product truth**: `docs/PRD.md`, `docs/DECISIONS.md`, `docs/DECISIONS-v1.2-addendum.md`
  (D23 = per-set concurrent bookings), `docs/MILESTONES.md`.
- **Numbers that must never drift**: `docs/GOLDEN-TESTS.md` → asserted by `tests/golden.test.ts`.
- **Approved screens**: the Claude Design canvas "UndrCtrl Studios — Design System" (50 artboards).

## Getting started

```bash
npm install
cp .env.example .env.local   # fill from the Supabase project (Local/Staging only)
npm test                     # golden table must be green before touching pricing code
npm run dev
```

Migrations live in `supabase/migrations/` and are applied via the Supabase MCP/CLI — reviewed by
hand before running anywhere but Local (rule 9).
