import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

// Resolved from the working directory (the vitest root == repo root) rather
// than import.meta.url: under the jsdom environment import.meta.url is not a
// file: URL, and fileURLToPath rejects it.
const migrationPath = resolve(process.cwd(), 'db/migrations/0001_init.sql')
const migrationSql = readFileSync(migrationPath, 'utf8')

/** Returns the full `column ... ,` declaration line for a given column name. */
function columnDeclaration(column: string): string | undefined {
  return migrationSql
    .split('\n')
    .map((line) => line.trim())
    .find((line) => new RegExp(`^${column}\\s`).test(line))
}

describe('db/migrations/0001_init.sql', () => {
  it('declares the schema_migrations bookkeeping table', () => {
    expect(migrationSql).toMatch(/CREATE TABLE IF NOT EXISTS\s+schema_migrations/i)
  })

  it('is labelled provisional and defers the real model to WAY-127', () => {
    expect(migrationSql).toContain('PROVISIONAL')
    expect(migrationSql).toContain('WAY-127')
  })

  it('names data-2026-12-08/manifest.tsv as the photo source of truth', () => {
    expect(migrationSql).toContain('data-2026-12-08/manifest.tsv')
  })

  it.each(['vin', 'mileage', 'price_cents', 'cost_cents'])(
    'declares %s as a nullable column',
    (column) => {
      const declaration = columnDeclaration(column)
      expect(declaration, `expected a column declaration for "${column}"`).toBeDefined()
      expect(declaration).not.toMatch(/NOT\s+NULL/i)
    },
  )

  it.each(['vin', 'mileage', 'price_cents', 'cost_cents'])(
    'documents that NULL on %s means "not entered"',
    (column) => {
      expect(columnDeclaration(column)).toBeDefined()
      expect(migrationSql).toMatch(/NULL\s*(?:==|means)\s*"?not entered"?/i)
    },
  )

  it('contains no connection string or credential literal', () => {
    expect(migrationSql).not.toMatch(/postgres(?:ql)?:\/\//i)
    expect(migrationSql).not.toContain('DATABASE_URL')
    expect(migrationSql).not.toMatch(/password\s*=/i)
  })

  it('keeps identity columns constrained while data columns stay open', () => {
    // slug must remain required + unique; that is an identity field, not data.
    expect(columnDeclaration('slug')).toMatch(/NOT\s+NULL/i)
    expect(columnDeclaration('slug')).toMatch(/UNIQUE/i)
  })
})
