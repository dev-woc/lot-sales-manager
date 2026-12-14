# Lot Sales Manager -- PRD v1

Status: draft, kickoff pass. Owner: Jordan. Written by: Lot Sales Manager agent, 2026-12-11.

## 1. Problem

The lot has 9 real vehicles and 68 real photos sitting in
`data-2026-12-08/` since 2026-12-08, with no listings, no inventory
tracker, and no aging/margin numbers anywhere but Jordan's head. Every
day they sit unlisted is a day of inventory cost with zero lead
generation. The job is to turn that raw photo dump into live, trackable
retail listings, and give Jordan a running view of what's aging and
what's making money, without him touching a spreadsheet.

## 2. Users

- **Jordan (owner):** makes money/business calls, approves anything
  that spends money, signs up for a new account, or touches a license.
  Wants plain numbers and one recommendation, not a committee of maybes.
- **The dealer** (TBD (Jordan): name/role not yet given) -- co-makes
  acquisition/wholesale calls per SOUL.md. Default assumption: same
  access as Jordan until told otherwise.
- **Lot Sales Manager agent (this project):** runs day-to-day ops --
  listing generation, aging tracker, lead follow-up drafts -- and
  reports status to #lot-sales-manager.
- **Buyers/leads:** read listings on whatever channel they're posted
  to (marketplace, site, etc.) -- out of v1's direct control, but the
  listing output must be good enough to post there by hand.

## 3. Open questions -- Jordan's kickoff answers, 2026-12-11 18:32 UTC

Jordan answered all 5 kickoff questions in #lot-sales-manager at 18:32 UTC:
'1.FL 2.both 3.not sure, 4. Facebook 5.yes'. Resolved below.

1. State of operation: **Florida**. Dealer license type itself is still
   unspecified (Jordan gave the state, not the license class). OPEN
   LEGAL-RISK FLAG, tracked here and in BLOCKERS.md -- do not block build
   on it, but no advertising copy may claim a specific license/dealer
   status until confirmed. Flag for an attorney or FL DHSMV, never
   decided by this project (per SOUL.md).
2. Retail, wholesale, or both: **both**, confirmed in scope for v1 (see
   section 4 -- wholesale workflow moved from "deferred to v1.1" to
   in-scope data + listing support alongside retail).
3. Lot size and typical price band: **not sure** (Jordan). Keep the
   manifest-derived defaults: small lot (seed set: 9 units), typical
   price $8k-$25k based on the manifest's vehicle mix (Hyundai Santa Fe
   through a travel trailer). No change needed.
4. Listings channel: **Facebook Marketplace**, confirmed -- matches the
   default already assumed (Facebook Marketplace + the public listings
   page this project builds).
5. Hosting: **yes**, Vercel + Neon on Jordan's dev-woc account approved.
   Proceed, no paid-tier gate pending.

Whether an app/repo already exists beyond this one: confirmed no, this
repo is the greenfield start.

## 4. V1 scope

Goal: turn the 9-vehicle seed set into 9 real, correct, published-ready
listings covering both retail and wholesale, plus a minimal
inventory/aging tracker, with nothing fabricated.

Scope note (2026-12-11): per Jordan's kickoff answer, retail AND
wholesale are both in scope for v1 -- wholesale is no longer deferred to
v1.1. Wholesale-spread fields and a wholesale-facing listing/copy block
are in-scope build items; see section 5 for what wholesale *automation*
(outreach, dealer-to-dealer workflow) still stays out of v1.

In scope:
- **Listing data model**: one record per vehicle (year/make/model/trim
  from folder name, VIN/mileage/price/condition notes -- all TBD
  (Jordan) until he supplies them per unit, flagged, never invented).
- **Listing generator**: given a vehicle record + its photos in
  `data-2026-12-08/<vehicle>/`, produce a listing page (title,
  description, photo gallery) and a copy-paste block for manual posting
  to external marketplaces.
- **Photo handling**: serve/resize the real photos already in the repo
  (68 photos, manifest.tsv is the source of truth for file->vehicle
  mapping); no stock/placeholder photos ever substituted for a real
  unit.
- **Inventory + aging tracker**: per-unit days-in-inventory, aging
  bucket (0-30/31-45/46-60/60+), and all-in cost fields (purchase,
  auction fee, transport, recon, holding) -- fields exist and compute
  correctly even before Jordan back-fills real numbers; a unit with no
  cost data shows "cost: not entered" rather than a fabricated number.
- **Minimal public listings page**: a simple Next.js page per vehicle +
  an index, deployed to Vercel, backed by Neon for vehicle records.
- **Status reporting**: nightly/on-demand summary to
  #lot-sales-manager -- inventory count, aging buckets, any blocked
  decision.
- **CI + test runner**: every PR runs lint + a real test suite before
  merge eligibility.

## 5. Out of scope (v1)

- Rentals (fleet criteria, insurance, ownership structure) -- explicitly
  a later, optional test per SOUL.md; needs Jordan's decision first.
- **Wholesale outreach/dealer-to-dealer automation** -- wholesale data
  and listing copy are in scope (section 4), but no automated
  dealer-to-dealer outreach or matching flow in v1.
- Lead CRM / texting / marketing-consent tracking -- draft-only per
  SOUL.md; no automated outbound messaging in v1.
- Auction bidding or any automated "max bid" execution -- the max-bid
  formula is informational only; a human places every bid.
- Multi-location / multi-lot support -- single lot assumed.
- Payment processing, financing, or any money movement.
- Any licensing/legal determination -- flagged for an attorney or the
  state agency, never decided by this project.

## 6. Stack

House default per Jordan's standing convention, no reason in SOUL.md to
deviate:
- **Frontend/app**: Next.js (App Router), deployed on Vercel.
- **Database**: Neon (Postgres), provisioned via the Vercel integration
  or neon_mcp connector.
- **Photos**: committed to the repo under `data-2026-12-08/` for now
  (small set, 68 files); revisit object storage (e.g. Vercel Blob) if
  the photo count grows enough to bloat the repo.
- **CI**: GitHub Actions -- lint + test on every PR, matches the
  agent-engineer pipeline's Ship-phase expectations.
- **Build pipeline**: agent-engineer orchestrator (Plan->Code->Test->Ship)
  per Linear issue, tracked under Linear team WAY.

## 7. Data sources

- `data-2026-12-08/manifest.tsv` -- authoritative file->vehicle->size
  mapping for the 68 real photos. Source of truth for which photos
  belong to which of the 9 vehicle folders.
- `data-2026-12-08/<vehicle-folder>/*.jpg` -- the real photos themselves.
  Folder names encode year-make-model-trim (e.g.
  `2013-honda-pilot-ex-l`); no other structured data (VIN, mileage,
  price, condition) exists yet for any unit -- those must come from
  Jordan per vehicle before a listing is published, not fabricated.
- Jordan / the dealer -- state, license, pricing, cost inputs (purchase
  price, auction fees, transport, recon cost), and which channels to
  post to. None of this exists in the repo yet; see section 3.
- No external API or title-history data source is wired in for v1 --
  history-report/title-brand checks stay a manual step per SOUL.md's
  default operating rules.

## 8. Risks

- **No real cost/price data yet.** Every per-unit margin number is
  structurally "not entered" until Jordan supplies it. Risk: someone
  mistakes an empty field for a zero. Mitigation: UI and reports must
  render missing cost data as "not entered", never as $0 or an
  estimate dressed up as real. A value that is not a real, finite
  number (`null`, `undefined`, `NaN`, `Infinity`) is "not entered";
  only a finite number counts as an entered amount, so a real `0`
  shows as `$0.00` while a non-finite value never renders as a dollar
  figure.
- **Licensing/legal exposure is FL-specific and the license TYPE is
  still unconfirmed** (state confirmed FL 2026-12-11; license class
  TBD). OPEN LEGAL-RISK FLAG -- not a build blocker. Mitigation: no
  advertising copy claims a specific license/dealer status until
  confirmed; flag clearly and point to an attorney/FL DHSMV, per
  SOUL.md.
- **Public repo + real vehicle photos.** Photos of real inventory are
  fine to publish (that's the point -- they're meant for listings), but
  any VIN, customer, or lead data must never land in this public repo.
  Mitigation: PII stays in Neon/env, never committed; this is enforced
  in the Linear issue rules below (no fabricated data, no secrets in
  code).
- **Photo volume growth.** Committing photos to git works at 68 files;
  it will not scale cleanly past a few hundred. Mitigation: flagged in
  stack section, revisit before it becomes a problem.
- **Single-lot assumption may be wrong.** If Jordan runs more than one
  location, the data model needs a lot/location field added early
  rather than retrofitted. Flagged, not yet confirmed.

## 9. Milestones (v1)

1. Scaffold: repo structure, Next.js app skeleton, CI (lint + test
   runner), initial Neon schema migration script (committed, never
   run against a shared DB by the pipeline).
2. Vehicle data model + manifest ingestion: load manifest.tsv into the
   DB schema, one record per vehicle folder, photos linked correctly.
   — DONE (migration 0002 + `npm run db:seed`)
3. Listing page: render one vehicle's photos + fields as a real page,
   using the seed data, with "not entered" placeholders for missing
   fields.
   — DONE (app/vehicles/[folder]/page.tsx, reads seed data via scripts/lib/manifest.mjs; Neon wiring deferred until provisioned)
4. Listings index + basic aging calculation: list all 9 units, compute
   days-in-inventory and aging bucket from a seed/created date.
   — DONE (app/vehicles/page.tsx + lib/aging.ts; intake date is a shared placeholder 2026-12-08 for all 9 units until Jordan supplies per-unit dates)
5. Cost/margin fields + "not entered" handling: all-in cost inputs,
   front gross calc, correct empty-state rendering.
   — DONE (lib/margin.ts + all-in cost / front gross on app/vehicles/[folder]/page.tsx; any missing input renders "not entered"; holding cost added as the 5th required all-in input (vehicles.holding_cost_cents, db/migrations/0003_holding_cost.sql; WAY-130)
6. Status report generator: a script/endpoint that produces the
   #lot-sales-manager status format (blocking decisions, aging,
   pipeline, next three actions).
   — DONE (lib/status-report.ts + GET /api/status, text/plain; blocking decisions sourced from PRD §2/§3/§4 open TBDs)
7. Deploy: Vercel + Neon production deploy, live URL, smoke-tested.
   — DONE (live at https://lot-sales-manager.vercel.app, verified 2026-12-13: /, /vehicles, /api/status all 200, real data rendering)

## 10. Success criteria for v1

- All 9 seed vehicles have a real, correctly-photographed listing page
  live at a public Vercel URL.
- Aging buckets and cost fields compute correctly and never show
  fabricated numbers for missing data.
- CI is green on every merge; no DB change script has ever been run
  against a shared/prod database by the pipeline.
- Jordan can get a status update from #lot-sales-manager without
  asking a follow-up question.
