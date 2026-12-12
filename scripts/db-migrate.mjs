#!/usr/bin/env node
/**
 * db-migrate.mjs -- applies SQL migrations in db/migrations/.
 *
 * SAFETY: DRY-RUN BY DEFAULT.
 *   Run with no arguments and this prints the migration SQL to stdout and exits
 *   0 WITHOUT opening any database connection.
 *
 *   `--apply` is required to actually connect, and it refuses to run unless the
 *   connection string is present in the environment.
 *
 * This script is committed as a plain file only. The pipeline (CI, `build`,
 * `test`) never invokes it, and it is never pointed at a shared or production
 * database by this repository's automation.
 */

import { readdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'db', 'migrations')

const apply = process.argv.includes('--apply')

async function readMigrations() {
  const entries = await readdir(migrationsDir)
  const sqlFiles = entries.filter((name) => name.endsWith('.sql')).sort()

  return Promise.all(
    sqlFiles.map(async (name) => ({
      name,
      sql: await readFile(join(migrationsDir, name), 'utf8'),
    })),
  )
}

const migrations = await readMigrations()

if (migrations.length === 0) {
  console.error(`No .sql migrations found in ${migrationsDir}`)
  process.exit(1)
}

if (!apply) {
  console.log('DRY RUN -- no database connection will be opened.')
  console.log(`Would apply ${migrations.length} migration(s) from db/migrations/:\n`)

  for (const migration of migrations) {
    console.log(`-- ===== ${migration.name} =====`)
    console.log(migration.sql.trimEnd())
    console.log()
  }

  console.log('Nothing was executed. Re-run with --apply to connect and execute.')
  process.exit(0)
}

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  console.error('Refusing to --apply: DATABASE_URL is not set in the environment.')
  console.error('Set it explicitly for the database you intend to migrate, then re-run.')
  process.exit(1)
}

// Imported lazily so the dry-run path above cannot open a connection.
const { neon } = await import('@neondatabase/serverless')
const sql = neon(connectionString)

for (const migration of migrations) {
  console.log(`Applying ${migration.name} ...`)
  // The Neon HTTP driver refuses multi-statement strings in one prepared
  // statement, so split on statement-terminating semicolons and run each
  // individually. These migration files contain no semicolons inside
  // string literals, so a naive split is safe here.
  const withoutComments = migration.sql
    .split('\n')
    .map((line) => line.replace(/--.*$/, ''))
    .join('\n')

  const statements = withoutComments
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0)

  for (const statement of statements) {
    await sql.query(statement)
  }
  console.log(`  ok: ${migration.name}`)
}

console.log(`Applied ${migrations.length} migration(s).`)
