import { describe, expect, it } from 'vitest'
import { displayCents } from '../lib/display'
import { allInCostCents, frontGrossCents, type MarginInputs } from '../lib/margin'

const full: MarginInputs = {
  price_cents: 750000,
  purchase_price_cents: 500000,
  auction_fee_cents: 25000,
  transport_cost_cents: 30000,
  recon_cost_cents: 45000,
}

const COST_KEYS = [
  'purchase_price_cents',
  'auction_fee_cents',
  'transport_cost_cents',
  'recon_cost_cents',
] as const

describe('margin math', () => {
  it('computes exact cents when all inputs are present', () => {
    expect(allInCostCents(full)).toBe(600000)
    expect(frontGrossCents(full)).toBe(150000)
    expect(displayCents(allInCostCents(full))).toBe('$6,000.00')
    expect(displayCents(frontGrossCents(full))).toBe('$1,500.00')
  })

  it('treats a real 0 as entered', () => {
    const v = { ...full, auction_fee_cents: 0 }
    expect(allInCostCents(v)).toBe(575000)
    expect(frontGrossCents(v)).toBe(175000)
  })

  describe.each([null, undefined])('missing cost value %s', (missing) => {
    it.each(COST_KEYS)('%s missing yields null, not a partial sum', (key) => {
      const v = { ...full, [key]: missing } as MarginInputs
      const partial = 600000 - full[key]!
      expect(allInCostCents(v)).toBeNull()
      expect(allInCostCents(v)).not.toBe(partial)
      expect(frontGrossCents(v)).toBeNull()
      expect(frontGrossCents(v)).not.toBe(750000 - partial)
      expect(displayCents(allInCostCents(v))).toBe('not entered')
      expect(displayCents(frontGrossCents(v))).toBe('not entered')
    })
  })

  it('has cost but null front gross when price is missing', () => {
    for (const price_cents of [null, undefined]) {
      const v = { ...full, price_cents }
      expect(allInCostCents(v)).toBe(600000)
      expect(frontGrossCents(v)).toBeNull()
      expect(displayCents(frontGrossCents(v))).toBe('not entered')
    }
  })

  it('returns null for both when all fields are missing', () => {
    const v: MarginInputs = {
      price_cents: null,
      purchase_price_cents: null,
      auction_fee_cents: null,
      transport_cost_cents: null,
      recon_cost_cents: null,
    }
    expect(allInCostCents(v)).toBeNull()
    expect(frontGrossCents(v)).toBeNull()
    expect(displayCents(allInCostCents(v))).toBe('not entered')
    expect(displayCents(frontGrossCents(v))).toBe('not entered')
  })

  it('allows negative front gross', () => {
    expect(frontGrossCents({ ...full, price_cents: 500000 })).toBe(-100000)
  })
})
