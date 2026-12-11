import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

const sql = readFileSync(resolve(process.cwd(), 'db/migrations/0002_vehicle_model.sql'), 'utf8')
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

describe('db/migrations/0002_vehicle_model.sql', () => {
  it('starts with the NULL == not entered comment', () => {
    expect(sql.startsWith('-- NULL == "not entered"')).toBe(true)
  })

  it('adds the new vehicle columns', () => {
    for (const c of [
      'folder_name',
      'condition_notes',
      'purchase_price_cents',
      'auction_fee_cents',
      'transport_cost_cents',
      'recon_cost_cents',
      'intake_date',
      'status',
    ]) {
      expect(addColumn('vehicles', c), c).toBeDefined()
    }
    expect(addColumn('vehicle_photos', 'position')).toBeDefined()
  })

  it('leaves collected-data columns nullable with no default', () => {
    for (const c of [
      'folder_name',
      'vin',
      'mileage',
      'price_cents',
      'purchase_price_cents',
      'auction_fee_cents',
      'transport_cost_cents',
      'recon_cost_cents',
      'condition_notes',
      'intake_date',
    ]) {
      const decl = addColumn('vehicles', c)
      if (decl === undefined) continue // vin/mileage/price_cents live in 0001
      expect(decl, c).not.toMatch(/NOT NULL/i)
      expect(decl, c).not.toMatch(/DEFAULT/i)
    }
  })

  it('constrains status', () => {
    const decl = addColumn('vehicles', 'status')!
    expect(decl).toMatch(/DEFAULT 'intake'/)
    for (const s of ['intake', 'listed', 'sold', 'wholesale']) expect(decl).toContain(`'${s}'`)
  })

  it('has the unique indexes', () => {
    expect(sql).toMatch(/CREATE UNIQUE INDEX IF NOT EXISTS \w+ ON vehicles \(folder_name\)/)
    expect(sql).toMatch(
      /CREATE UNIQUE INDEX IF NOT EXISTS \w+\s+ON vehicle_photos \(vehicle_id, filename\)/,
    )
  })

  it('is idempotent in every statement', () => {
    expect(statements.length).toBeGreaterThan(0)
    for (const s of statements) {
      expect(s, s).toMatch(/IF NOT EXISTS/i)
    }
  })

  it('contains no credential literals', () => {
    expect(sql).not.toMatch(/DATABASE_URL|postgres(ql)?:\/\/|password\s*=/i)
  })

  it('keeps 0001 present', () => {
    expect(existsSync(resolve(process.cwd(), 'db/migrations/0001_init.sql'))).toBe(true)
  })
})
