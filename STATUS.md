# Status -- 2026-12-12

## Deploy (WAY-132): DONE

- Vercel project `lot-sales-manager` created/linked under the `dev-woc`
  (devwocs-projects) account, GitHub repo connected for CI deploys.
- Neon provisioned via `vercel integration add neon --non-interactive`
  (`neon-cinnabar-river`). `DATABASE_URL` and related Neon/Postgres env
  vars are set by the integration across Production/Preview/Development
  -- no manual env vars were needed; the code only reads `DATABASE_URL`.
- Migrations applied to the live Neon database: `db/migrations/0001_init.sql`,
  `db/migrations/0002_vehicle_model.sql` (via `npm run db:migrate -- --apply`).
  Fixed a bug in `scripts/db-migrate.mjs`: the Neon HTTP driver rejects
  multi-statement SQL in one call; the script now splits each migration
  file into individual statements before executing.
- Seeded: `npm run db:seed -- --apply` loaded all 9 vehicles / 68 photos
  from `data-2026-12-08/manifest.tsv` into Neon (idempotent, never
  overwrites VIN/price/cost/notes/intake date/status).
- Deployed production from `main`: `vercel deploy --prod --yes` -> READY.
- Disabled Vercel Authentication (SSO) deployment protection so the
  production URL is publicly reachable without a Vercel login, per the
  issue's acceptance criteria.
- Live URL: https://lot-sales-manager.vercel.app
- Smoke test (curl against the live URL):
  - `/vehicles` (listings index) -> 200, renders all 9 real vehicles.
  - `/vehicles/2013-honda-pilot-ex-l` (one vehicle page) -> 200, renders
    year/make/model and "not entered" for missing VIN/price/cost (no
    fabricated data).
  - `/api/status` -> 200, status report endpoint live.

## Open items (unchanged, need Jordan)

- Per-unit VIN/mileage/price/cost/condition notes for all 9 vehicles --
  still "not entered" everywhere; the app renders that correctly, but no
  listing is postable to Facebook Marketplace until real numbers exist.
- FL dealer license class -- still unconfirmed (state is FL, license
  type TBD). No advertising copy may claim a specific license/dealer
  status until this is confirmed with an attorney or FL DHSMV.
- Dealer name/role -- still TBD.

## Pipeline

Milestones 1-7 per docs/PRD.md are now all done, including deploy.
Next build work (if any) should come from Jordan/new Linear issues --
no PRD v1 milestone remains open.
