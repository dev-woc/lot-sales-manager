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

## 3. Open questions (TBD (Jordan) -- defaults used until answered)

1. State of operation and dealer license type.
   Default: TBD (Jordan) -- assume no special handling (e.g. no
   title-washing/odometer rules beyond federal baseline) until confirmed.
2. Retail, wholesale, or both.
   Default: TBD (Jordan) -- assume retail-first (matches the 9-vehicle
   seed set), wholesale deferred to v1.1.
3. Lot size and typical price band.
   Default: TBD (Jordan) -- assume small lot (seed set: 9 units) and
   typical price $8k-$25k based on the manifest's vehicle mix (Hyundai
   Santa Fe through a travel trailer).
4. Where listings get posted today (Facebook Marketplace, Craigslist,
   a dealer site, etc.).
   Default: TBD (Jordan) -- assume Facebook Marketplace + a simple
   public listings page this project builds, until told otherwise.
5. Whether an app/repo already exists beyond this one.
   Default: no -- confirmed by routing note, this repo is the
   greenfield start.
6. Hosting budget / Vercel+Neon account ownership for this project.
   Default: house standard (Vercel + Neon on Jordan's dev-woc account),
   needs Jordan's go-ahead before any paid tier or new service account.

## 4. V1 scope

Goal: turn the 9-vehicle seed set into 9 real, correct, published-ready
listings, plus a minimal inventory/aging tracker, with nothing
fabricated.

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
- Wholesale workflow automation (dealer-to-dealer moves) -- track the
  *data* (wholesale spread field exists) but no automated wholesale
  listing/outreach flow in v1.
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
  estimate dressed up as real.
- **Licensing/legal exposure is state-specific and unconfirmed** (see
  open question 1). Mitigation: no advertising copy claims a specific
  license/dealer status until confirmed; flag clearly and point to an
  attorney/state agency, per SOUL.md.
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
3. Listing page: render one vehicle's photos + fields as a real page,
   using the seed data, with "not entered" placeholders for missing
   fields.
4. Listings index + basic aging calculation: list all 9 units, compute
   days-in-inventory and aging bucket from a seed/created date.
5. Cost/margin fields + "not entered" handling: all-in cost inputs,
   front gross calc, correct empty-state rendering.
6. Status report generator: a script/endpoint that produces the
   #lot-sales-manager status format (blocking decisions, aging,
   pipeline, next three actions).
7. Deploy: Vercel + Neon production deploy, live URL, smoke-tested.

## 10. Success criteria for v1

- All 9 seed vehicles have a real, correctly-photographed listing page
  live at a public Vercel URL.
- Aging buckets and cost fields compute correctly and never show
  fabricated numbers for missing data.
- CI is green on every merge; no DB change script has ever been run
  against a shared/prod database by the pipeline.
- Jordan can get a status update from #lot-sales-manager without
  asking a follow-up question.
