# lot-sales-manager

Day-to-day operations assistant for a small used-car lot: inventory
aging/margin tracking, acquisition/wholesale/rental decisions, and
listing generation from real lot photos.

Origin: adapted from an OpenClaw template (`lot-sales-manager` CLAW.md,
2026-12-05) into the current Hermes pipeline.

Real seed data: `data-2026-12-08/` -- 9 vehicles, 68 photos, manifest.tsv,
collected 2026-12-08, not yet turned into listings.

## Scope

`docs/PRD.md` is the source of truth for scope, milestones, and stack
decisions. Read it there rather than duplicating it here.

## Development

Requires Node >= 20.9.0 (see `.nvmrc`).

```sh
npm ci          # install from the committed lockfile
npm run dev     # start the dev server
npm run build   # production build
npm run lint    # ESLint (flat config)
npm test        # Vitest
```

Other scripts: `npm run typecheck` (`tsc --noEmit`), `npm run test:watch`.

### Environment

No configuration is required to install, lint, test, or build. Database work is
not part of the build or test path; see `db/README.md`. If you ever need a
connection string for manual work, copy `env.example` to `.env` and fill it in
yourself -- `.env` is gitignored and no credential ever belongs in this repo.

### Working rule: never invent a number

A value that was not collected renders as `not entered`, never as `0` or an
estimate. The shared contract lives in `lib/display.ts`.
