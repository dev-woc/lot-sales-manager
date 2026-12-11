# db/ -- committed SQL, never auto-executed

The files in this directory are **committed artifacts only**.

- `migrations/0001_init.sql` is a **provisional** schema.
- `../scripts/db-migrate.mjs` **dry-runs by default**: with no `--apply` flag it
  prints the SQL and exits 0 having opened no connection at all.

These scripts are **never run against a shared or production database by the
pipeline**. `db:migrate` is deliberately not part of `build`, `test`, or the CI
workflow, and the CI workflow contains no database credentials of any kind.

No connection string is stored in this repository. If you ever run this against
a real database, that is a deliberate, manual, human action taken outside CI --
and you supply the connection string yourself through your own environment.
