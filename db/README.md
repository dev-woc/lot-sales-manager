# db/ -- committed SQL, never auto-executed

The files in this directory are **committed artifacts only**.

- `migrations/0001_init.sql` is a **provisional** schema.
- `../scripts/db-migrate.mjs` **dry-runs by default**: with no `--apply` flag it
  prints the SQL and exits 0 having opened no connection at all.

- `migrations/0002_vehicle_model.sql` extends the vehicle model (folder name,
  cost/notes columns, status, photo position, unique indexes). It is
  idempotent, and `NULL` means "not entered": nothing is defaulted or backfilled.
- `../scripts/seed-vehicles.mjs` (`npm run db:seed`) loads
  `data-2026-12-08/manifest.tsv` (9 vehicles, 68 photos). It is **dry-run by
  default**, needs `--apply` plus `DATABASE_URL` to connect, is safe to re-run
  (it never overwrites VIN, mileage, price, cost, notes, intake date or status),
  and is **never run by CI**.

These scripts are **never run against a shared or production database by the
pipeline**. `db:migrate` is deliberately not part of `build`, `test`, or the CI
workflow, and the CI workflow contains no database credentials of any kind.

No connection string is stored in this repository. If you ever run this against
a real database, that is a deliberate, manual, human action taken outside CI --
and you supply the connection string yourself through your own environment.
