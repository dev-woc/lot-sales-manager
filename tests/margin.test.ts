import { describe, expect, it } from 'vitest'
import { displayCents } from '../lib/display'
import { allInCostCents, frontGrossCents, type MarginInputs } from '../lib/margin'

const full: MarginInputs = {
  price_cents: 750000,
  purchase_price_cents: 500000,
  auction_fee_cents: 25000,
  transport_cost_cents: 30000,
  recon_cost_cents: 45000,
  holding_cost_cents: 20000,
}

const COST_KEYS = [
  'purchase_price_cents',
  'auction_fee_cents',
  'transport_cost_cents',
  'recon_cost_cents',
  'holding_cost_cents',
] as const

describe('margin math', () => {
  // Acceptance (a): every input present -> a real number.
  it('(a) computes exact cents when all 5 inputs are present', () => {
    expect(allInCostCents(full)).toBe(620000)
    expect(frontGrossCents(full)).toBe(130000)
    expect(displayCents(allInCostCents(full))).toBe('$6,200.00')
    expect(displayCents(frontGrossCents(full))).toBe('$1,300.00')
  })

  it('includes holding cost rather than deferring it', () => {
    const withoutHolding = { ...full, holding_cost_cents: 0 }
    expect(allInCostCents(full)! - allInCostCents(withoutHolding)!).toBe(20000)
  })

  it('treats a real 0 as entered', () => {
    const v = { ...full, auction_fee_cents: 0 }
    expect(allInCostCents(v)).toBe(595000)
    expect(frontGrossCents(v)).toBe(155000)
  })

  // Acceptance (b): exactly one missing input -> null / "not entered".
  describe.each([null, undefined])('missing cost value %s', (missing) => {
    it.each(COST_KEYS)('(b) %s missing yields null, not a partial sum', (key) => {
      const v = { ...full, [key]: missing } as MarginInputs
      const partial = 620000 - full[key]!
      expect(allInCostCents(v)).toBeNull()
      expect(allInCostCents(v)).not.toBe(partial)
      expect(frontGrossCents(v)).toBeNull()
      expect(frontGrossCents(v)).not.toBe(750000 - partial)
      expect(displayCents(allInCostCents(v))).toBe('not entered')
      expect(displayCents(frontGrossCents(v))).toBe('not entered')
    })
  })

  it('(b) holding_cost_cents missing while the other 4 are present yields null, not the 4-input sum', () => {
    for (const missing of [null, undefined]) {
      const v = { ...full, holding_cost_cents: missing }
      const fourInputSum = 600000
      expect(allInCostCents(v)).toBeNull()
      expect(allInCostCents(v)).not.toBe(fourInputSum)
      expect(frontGrossCents(v)).toBeNull()
      expect(frontGrossCents(v)).not.toBe(750000 - fourInputSum)
      expect(displayCents(allInCostCents(v))).toBe('not entered')
      expect(displayCents(frontGrossCents(v))).toBe('not entered')
    }
  })

  it('has cost but null front gross when price is missing', () => {
    for (const price_cents of [null, undefined]) {
      const v = { ...full, price_cents }
      expect(allInCostCents(v)).toBe(620000)
      expect(frontGrossCents(v)).toBeNull()
      expect(displayCents(frontGrossCents(v))).toBe('not entered')
    }
  })

  // Acceptance (c): nothing present -> null / "not entered".
  it('(c) returns null for both when all fields are missing', () => {
    const v: MarginInputs = {
      price_cents: null,
      purchase_price_cents: null,
      auction_fee_cents: null,
      transport_cost_cents: null,
      recon_cost_cents: null,
      holding_cost_cents: null,
    }
    expect(allInCostCents(v)).toBeNull()
    expect(frontGrossCents(v)).toBeNull()
    expect(displayCents(allInCostCents(v))).toBe('not entered')
    expect(displayCents(frontGrossCents(v))).toBe('not entered')
  })

  it('(c) returns null for both when all fields are undefined', () => {
    const v: MarginInputs = {
      price_cents: undefined,
      purchase_price_cents: undefined,
      auction_fee_cents: undefined,
      transport_cost_cents: undefined,
      recon_cost_cents: undefined,
      holding_cost_cents: undefined,
    }
    expect(allInCostCents(v)).toBeNull()
    expect(frontGrossCents(v)).toBeNull()
    expect(displayCents(allInCostCents(v))).toBe('not entered')
    expect(displayCents(frontGrossCents(v))).toBe('not entered')
  })

  it('allows negative front gross', () => {
    expect(frontGrossCents({ ...full, price_cents: 500000 })).toBe(-120000)
  })
})
