import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

// Resolved from the working directory (the vitest root == repo root) rather
// than import.meta.url: under the jsdom environment import.meta.url is not a
// file: URL, and fileURLToPath rejects it.
const sql = readFileSync(resolve(process.cwd(), 'db/migrations/0003_holding_cost.sql'), 'utf8')
const statements = sql
  .split('\n')
  .filter((l) => !l.trim().startsWith('--'))
  .join('\n')
  .split(';')
  .map((s) => s.trim())
  .filter(Boolean)

function addColumn(table: string, column: string): string | undefined {
  return statements.find((s) =>
    new RegExp(`^ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${column}\\s`, 'i').test(s),
  )
}

describe('db/migrations/0003_holding_cost.sql', () => {
  it('starts with the NULL == not entered comment', () => {
    expect(sql.startsWith('-- NULL == "not entered"')).toBe(true)
  })

  it('adds holding_cost_cents to vehicles', () => {
    expect(addColumn('vehicles', 'holding_cost_cents')).toBeDefined()
  })

  it('does not default, constrain or backfill holding_cost_cents', () => {
    const decl = addColumn('vehicles', 'holding_cost_cents')!
    expect(decl).not.toMatch(/NOT\s+NULL/i)
    expect(decl).not.toMatch(/DEFAULT/i)
  })

  it('is idempotent in every statement', () => {
    expect(statements).toHaveLength(1)
    for (const s of statements) {
      expect(s, s).toMatch(/IF NOT EXISTS/i)
    }
  })

  it('backfills nothing: there are no UPDATE statements', () => {
    expect(sql).not.toMatch(/\bUPDATE\b/i)
  })

  it('contains no credential literals', () => {
    expect(sql).not.toMatch(/DATABASE_URL|postgres(ql)?:\/\/|password\s*=/i)
  })

  it('leaves 0001 and 0002 in place and ordered before it', () => {
    expect(existsSync(resolve(process.cwd(), 'db/migrations/0001_init.sql'))).toBe(true)
    expect(existsSync(resolve(process.cwd(), 'db/migrations/0002_vehicle_model.sql'))).toBe(true)
  })
})
