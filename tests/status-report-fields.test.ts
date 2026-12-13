import { describe, expect, it } from 'vitest'
import { agingBucketCounts, fieldEntryCounts, generateStatusReport } from '../lib/status-report'
import type { FieldEntryInput } from '../lib/status-report'
import { getAllVehicles } from '../lib/vehicles'
import { GET } from '../app/api/status/route'

const vehicles = getAllVehicles()
const asOf = new Date('2026-12-11T00:00:00Z')
const report = generateStatusReport({ vehicles, asOf })
const FIELDS = ['VIN', 'Mileage', 'Price', 'Cost (all-in)', 'Condition']

const blank: FieldEntryInput = {
  vin: null,
  mileage: null,
  price_cents: null,
  condition_notes: null,
  purchase_price_cents: null,
  auction_fee_cents: null,
  transport_cost_cents: null,
  recon_cost_cents: null,
  holding_cost_cents: null,
}

describe('fieldEntryCounts', () => {
  it('reports every tracked field as not entered for all 9 units', () => {
    const rows = fieldEntryCounts(vehicles)
    expect(rows.map((r) => r.field)).toEqual(FIELDS)
    for (const r of rows) {
      expect(r.entered).toBe(0)
      expect(r.notEntered).toBe(9)
    }
  })

  it('counts a real 0 as entered and null/empty string as not entered', () => {
    const rows = fieldEntryCounts([
      { ...blank, price_cents: 0, vin: '' },
      {
        ...blank,
        mileage: 0,
        purchase_price_cents: 0,
        auction_fee_cents: 0,
        transport_cost_cents: 0,
        recon_cost_cents: 0,
        holding_cost_cents: 0,
      },
    ])
    const by = Object.fromEntries(rows.map((r) => [r.field, r]))
    expect(by.Price).toEqual({ field: 'Price', entered: 1, notEntered: 1 })
    expect(by.VIN).toEqual({ field: 'VIN', entered: 0, notEntered: 2 })
    expect(by.Mileage.entered).toBe(1)
    expect(by['Cost (all-in)'].entered).toBe(1)
    expect(by.Condition.entered).toBe(0)
  })
})

describe('status report field sections', () => {
  it('has separate real-numbers and not-entered sections', () => {
    expect(report).toContain('Real numbers (from data):')
    expect(report).toContain('Not entered (per field):')
    expect(report.indexOf('Real numbers')).toBeLessThan(report.indexOf('Not entered (per field)'))
    expect(report.indexOf('Not entered (per field)')).toBeLessThan(
      report.indexOf('Blocking decisions'),
    )
  })

  it('has one not-entered line per field', () => {
    const section = report.split('Not entered (per field):')[1].split('Blocking decisions')[0]
    for (const f of FIELDS) {
      const line = section.split('\n').find((l) => l.startsWith(`- ${f}:`))
      expect(line).toBeDefined()
      expect(line).toContain('not entered')
      expect(line).toContain('not entered for 9/9 units')
    }
    expect(section).toContain('- VIN: not entered for 9/9 units (entered 0/9)')
    expect(section).not.toMatch(/\$\s*\d/)
  })

  it('has no dollar amounts or fabricated values anywhere', () => {
    expect(report).not.toMatch(/\$\s*\d/)
    for (const bad of ['null', 'undefined', 'NaN', '$0']) expect(report).not.toContain(bad)
  })

  it('bucket counts sum to 9 with 0-30 at 9 as of 2026-12-11', () => {
    const c = agingBucketCounts(vehicles, asOf)
    expect(Object.values(c).reduce((a, b) => a + b, 0)).toBe(9)
    expect(c['0-30']).toBe(9)
    expect(report).toContain('- 0-30: 9')
  })

  it('GET body includes the not-entered section', async () => {
    const body = await GET().text()
    expect(body).toContain('Not entered')
  })
})
