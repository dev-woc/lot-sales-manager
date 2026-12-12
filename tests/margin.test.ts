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

  // Acceptance (a), worked example in round made-up fixture numbers:
  // price 1,000,000; costs 500,000 + 50,000 + 30,000 + 40,000 + 20,000.
  it('(a) worked example: price 1,000,000 over 640,000 of cost gives front gross 360,000', () => {
    const v: MarginInputs = {
      price_cents: 1000000,
      purchase_price_cents: 500000,
      auction_fee_cents: 50000,
      transport_cost_cents: 30000,
      recon_cost_cents: 40000,
      holding_cost_cents: 20000,
    }
    expect(allInCostCents(v)).toBe(640000)
    expect(frontGrossCents(v)).toBe(360000)
    expect(displayCents(allInCostCents(v))).toBe('$6,400.00')
    expect(displayCents(frontGrossCents(v))).toBe('$3,600.00')
  })

  it('includes holding cost rather than deferring it', () => {
    const withoutHolding = { ...full, holding_cost_cents: 0 }
    expect(allInCostCents(full)! - allInCostCents(withoutHolding)!).toBe(20000)
  })

  // Holding cost is a plain operator-entered amount: it enters the sum exactly
  // as given, one-for-one. It is never derived from days-in-inventory, a
  // per-day rate, or anything else -- so the same 4 base costs plus any holding
  // figure H must give exactly base + H, for arbitrary H.
  it('passes holding cost through one-for-one, never derived from a rate or aging days', () => {
    const base: MarginInputs = {
      price_cents: 1000000,
      purchase_price_cents: 500000,
      auction_fee_cents: 50000,
      transport_cost_cents: 30000,
      recon_cost_cents: 40000,
      holding_cost_cents: 0,
    }
    const baseCost = 620000
    for (const holding of [0, 1, 20000, 137500, 999999]) {
      const v = { ...base, holding_cost_cents: holding }
      expect(allInCostCents(v)).toBe(baseCost + holding)
      expect(frontGrossCents(v)).toBe(1000000 - baseCost - holding)
    }
  })

  // The function reads only the 5 declared cost fields: aging-days/rate fields
  // supplied by a caller are ignored, so holding cost can never be computed
  // from them.
  it('ignores any aging-days or holding-rate field a caller might pass', () => {
    const v = {
      ...full,
      days_in_inventory: 62,
      holding_rate_cents_per_day: 1500,
      holding_cost_cents: 20000,
    } as MarginInputs
    expect(allInCostCents(v)).toBe(620000)
    expect(frontGrossCents(v)).toBe(130000)
  })

  it('treats a real 0 as entered', () => {
    const v = { ...full, auction_fee_cents: 0 }
    expect(allInCostCents(v)).toBe(595000)
    expect(frontGrossCents(v)).toBe(155000)
  })

  // A real 0 is an entered value in EVERY field, cost inputs and price alike:
  // it must yield a number, never null / "not entered". [key, all-in, front gross]
  const ZERO_CASES = [
    ['price_cents', 620000, -620000],
    ['purchase_price_cents', 120000, 630000],
    ['auction_fee_cents', 595000, 155000],
    ['transport_cost_cents', 590000, 160000],
    ['recon_cost_cents', 575000, 175000],
    ['holding_cost_cents', 600000, 150000],
  ] as const

  it.each(ZERO_CASES)(
    'a real 0 for %s counts as entered: all-in %i, front gross %i',
    (key, allIn, frontGross) => {
      const v = { ...full, [key]: 0 } as MarginInputs
      expect(allInCostCents(v)).toBe(allIn)
      expect(frontGrossCents(v)).toBe(frontGross)
      expect(allInCostCents(v)).not.toBeNull()
      expect(frontGrossCents(v)).not.toBeNull()
      expect(displayCents(allInCostCents(v))).not.toBe('not entered')
      expect(displayCents(frontGrossCents(v))).not.toBe('not entered')
    },
  )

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

  // Acceptance (b) for the sixth input: `price_cents` missing (null or
  // undefined) leaves all-in cost intact but makes front gross null -- never
  // the cost figure itself, and never a partial sum.
  it('(b) price_cents missing yields null front gross, not the all-in cost', () => {
    for (const price_cents of [null, undefined]) {
      const v = { ...full, price_cents }
      expect(allInCostCents(v)).toBe(620000)
      expect(frontGrossCents(v)).toBeNull()
      expect(frontGrossCents(v)).not.toBe(620000)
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

  // A key omitted entirely (e.g. a row read before the column existed) is the
  // same as undefined: null, never 0.
  it('treats an omitted key the same as undefined, never 0', () => {
    for (const key of COST_KEYS) {
      const v = { ...full } as Record<string, number | null | undefined>
      delete v[key]
      expect(allInCostCents(v as unknown as MarginInputs)).toBeNull()
      expect(frontGrossCents(v as unknown as MarginInputs)).toBeNull()
    }
    const noPrice = { ...full } as Record<string, number | null | undefined>
    delete noPrice.price_cents
    expect(frontGrossCents(noPrice as unknown as MarginInputs)).toBeNull()
  })
})

// The WAY-130 acceptance criteria, restated one-to-one as named tests. The
// cases above probe the same behaviour from several angles; this block is the
// direct, literal statement of the three rules so a reader can check the
// acceptance list against the suite without inferring anything.
describe('WAY-130 acceptance', () => {
  const FULL: MarginInputs = {
    price_cents: 1000000,
    purchase_price_cents: 500000,
    auction_fee_cents: 50000,
    transport_cost_cents: 30000,
    recon_cost_cents: 40000,
    holding_cost_cents: 20000,
  }

  const ALL_INPUTS = ['price_cents', ...COST_KEYS] as const

  it('all inputs present -> real number', () => {
    const cost = allInCostCents(FULL)
    const frontGross = frontGrossCents(FULL)
    // Real numbers, not null: price 1,000,000 minus the 640,000 sum of costs.
    expect(typeof cost).toBe('number')
    expect(typeof frontGross).toBe('number')
    expect(cost).toBe(640000)
    expect(frontGross).toBe(360000)
    expect(Number.isFinite(cost)).toBe(true)
    expect(Number.isFinite(frontGross)).toBe(true)
  })

  it.each([null, undefined] as const)(
    'one missing -> not entered (%s), for each of the 6 inputs',
    (missing) => {
      for (const key of ALL_INPUTS) {
        const v = { ...FULL, [key]: missing } as MarginInputs
        // All-in cost depends on the 5 costs only; front gross depends on
        // price as well. Whichever of the two the missing input feeds, it
        // must be null -- never a partial sum, and never the other figure.
        if (key === 'price_cents') {
          expect(allInCostCents(v), `${key} should not affect all-in cost`).toBe(640000)
        } else {
          expect(allInCostCents(v), `all-in cost with ${key} missing`).toBeNull()
          const costText = displayCents(allInCostCents(v))
          expect(costText, `all-in cost display with ${key} missing`).toBe('not entered')
          expect(costText, `all-in cost display with ${key} missing`).not.toContain('$0')
        }
        expect(frontGrossCents(v), `front gross with ${key} missing`).toBeNull()
        const frontGrossText = displayCents(frontGrossCents(v))
        expect(frontGrossText, `front gross display with ${key} missing`).toBe('not entered')
        // Never a rendered "$0"/"$0.00": a missing input must not read as a
        // real, deliberate entry of zero.
        expect(frontGrossText, `front gross display with ${key} missing`).not.toContain('$0')
      }
    },
  )

  it('none present -> not entered', () => {
    for (const missing of [null, undefined] as const) {
      const v = Object.fromEntries(
        ALL_INPUTS.map((key) => [key, missing]),
      ) as unknown as MarginInputs
      expect(allInCostCents(v)).toBeNull()
      expect(frontGrossCents(v)).toBeNull()
      const costText = displayCents(allInCostCents(v))
      const frontGrossText = displayCents(frontGrossCents(v))
      expect(costText).toBe('not entered')
      expect(frontGrossText).toBe('not entered')
      // The empty state is exactly the placeholder: never a rendered $0.
      expect(costText).not.toContain('$0')
      expect(frontGrossText).not.toContain('$0')
    }
  })

  it('a real 0 counts as entered, not as missing', () => {
    const v = { ...FULL, holding_cost_cents: 0 }
    expect(allInCostCents(v)).toBe(620000)
    expect(frontGrossCents(v)).toBe(380000)
    expect(displayCents(frontGrossCents(v))).toBe('$3,800.00')
  })

  it('displayCents(frontGrossCents(x)): "$X.XX" when complete, "not entered" otherwise', () => {
    // Full case: a formatted dollar amount, not the placeholder.
    const full = displayCents(frontGrossCents(FULL))
    expect(full).toBe('$3,600.00')
    expect(full).toMatch(/^\$[\d,]+\.\d{2}$/)
    expect(full).not.toBe('not entered')

    // One-missing case, for every one of the 6 inputs.
    for (const key of ALL_INPUTS) {
      const oneMissing = displayCents(
        frontGrossCents({ ...FULL, [key]: null } as MarginInputs),
      )
      expect(oneMissing, `front gross display with ${key} missing`).toBe('not entered')
    }

    // None-present case.
    const nonePresent = displayCents(
      frontGrossCents(
        Object.fromEntries(ALL_INPUTS.map((key) => [key, null])) as unknown as MarginInputs,
      ),
    )
    expect(nonePresent).toBe('not entered')
  })
})

// A value that is not a real, finite amount is not an entered amount. `NaN`
// and `Infinity` are the two numbers that would otherwise slip past a bare
// `typeof === 'number'` check and render as "$NaN" / "$∞" -- a
// fabricated-looking figure, which is the one thing this module must never do.
describe('non-finite numbers are not entered', () => {
  const FULL: MarginInputs = {
    price_cents: 1000000,
    purchase_price_cents: 500000,
    auction_fee_cents: 50000,
    transport_cost_cents: 30000,
    recon_cost_cents: 40000,
    holding_cost_cents: 20000,
  }

  it.each([NaN, Infinity, -Infinity])(
    'allInCostCents is null when a cost input is %s',
    (bad) => {
      for (const key of COST_KEYS) {
        const v = { ...FULL, [key]: bad } as MarginInputs
        expect(allInCostCents(v), key).toBeNull()
        expect(frontGrossCents(v), key).toBeNull()
        expect(displayCents(allInCostCents(v))).toBe('not entered')
      }
    },
  )

  it.each([NaN, Infinity, -Infinity])(
    'frontGrossCents is null when price_cents is %s',
    (bad) => {
      const v = { ...FULL, price_cents: bad } as MarginInputs
      expect(allInCostCents(v)).toBe(640000)
      expect(frontGrossCents(v)).toBeNull()
      expect(displayCents(frontGrossCents(v))).toBe('not entered')
    },
  )

  it('never renders a non-finite amount as a dollar figure', () => {
    for (const bad of [NaN, Infinity, -Infinity]) {
      expect(displayCents(bad)).toBe('not entered')
      expect(displayCents(bad)).not.toContain('$')
    }
  })

  it('still treats a real 0 as entered', () => {
    expect(displayCents(0)).toBe('$0.00')
    expect(allInCostCents({ ...FULL, holding_cost_cents: 0 })).toBe(620000)
  })
})
