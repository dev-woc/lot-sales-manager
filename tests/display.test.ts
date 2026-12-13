import { describe, expect, it } from 'vitest'

import { agingBucket, type AgingBucket } from '../lib/aging'
import {
  type AgingTone,
  NOT_ENTERED,
  agingBucketLabel,
  agingBucketTone,
  displayCents,
  displayDollars,
  displayFrontGross,
  displayMileage,
  displayValue,
  pluralize,
} from '../lib/display'

describe('NOT_ENTERED', () => {
  it('is the exact lowercase phrase used across the project', () => {
    expect(NOT_ENTERED).toBe('not entered')
  })
})

describe('displayValue', () => {
  it('renders null as "not entered"', () => {
    expect(displayValue(null)).toBe('not entered')
  })

  it('renders undefined as "not entered"', () => {
    expect(displayValue(undefined)).toBe('not entered')
  })

  it('renders the empty string as "not entered"', () => {
    expect(displayValue('')).toBe('not entered')
  })

  it('returns the shared NOT_ENTERED constant, not a copy of the phrase', () => {
    expect(displayValue(null)).toBe(NOT_ENTERED)
    expect(displayValue(undefined)).toBe(NOT_ENTERED)
    expect(displayValue('')).toBe(NOT_ENTERED)
  })

  it('never renders a missing value as 0', () => {
    for (const missing of [null, undefined, '']) {
      const rendered = displayValue(missing)
      expect(rendered).not.toBe('0')
      expect(rendered).not.toBe(0)
      expect(rendered).not.toBe('0.00')
      expect(rendered).not.toBe('$0')
    }
  })

  it('treats the number 0 as a genuinely entered value, not as missing', () => {
    expect(displayValue(0)).toBe('0')
    expect(displayValue(0)).not.toBe(NOT_ENTERED)
  })

  it('treats the string "0" as a genuinely entered value, not as missing', () => {
    expect(displayValue('0')).toBe('0')
    expect(displayValue('0')).not.toBe(NOT_ENTERED)
  })

  it('does not coerce other falsy values into "not entered"', () => {
    expect(displayValue(false)).toBe('false')
    expect(displayValue(false)).not.toBe(NOT_ENTERED)
  })

  it('passes real values through as strings', () => {
    expect(displayValue('2013 Honda Pilot')).toBe('2013 Honda Pilot')
    expect(displayValue(123456)).toBe('123456')
  })

  it('is pure: repeated calls with the same input agree', () => {
    expect(displayValue(null)).toBe(displayValue(null))
    expect(displayValue('x')).toBe(displayValue('x'))
  })
})

describe('displayCents', () => {
  it('renders null and undefined as "not entered"', () => {
    expect(displayCents(null)).toBe(NOT_ENTERED)
    expect(displayCents(undefined)).toBe(NOT_ENTERED)
  })

  it('renders a real 0 as $0.00, never as "not entered"', () => {
    expect(displayCents(0)).toBe('$0.00')
    expect(displayCents(0)).not.toBe(NOT_ENTERED)
  })

  it('renders whole cents as USD with two decimal places', () => {
    expect(displayCents(12345)).toBe('$123.45')
    expect(displayCents(1)).toBe('$0.01')
    expect(displayCents(100)).toBe('$1.00')
  })

  it('groups thousands', () => {
    expect(displayCents(620000)).toBe('$6,200.00')
    expect(displayCents(100000000)).toBe('$1,000,000.00')
  })

  it('renders a negative amount as a negative dollar figure', () => {
    expect(displayCents(-120000)).toBe('-$1,200.00')
  })

  // A non-finite number is not an amount anyone entered. Rendering it would
  // produce "$NaN" / "$∞" -- a fabricated-looking figure, which is exactly
  // what the "never invent data" rule forbids.
  it.each([NaN, Infinity, -Infinity])(
    'renders the non-finite value %s as "not entered", never a dollar figure',
    (bad) => {
      expect(displayCents(bad)).toBe(NOT_ENTERED)
      expect(displayCents(bad)).not.toContain('$')
      expect(displayCents(bad)).not.toMatch(/NaN|∞/)
    },
  )
})

describe('displayMileage', () => {
  it('groups thousands and appends the unit', () => {
    expect(displayMileage(123456)).toBe('123,456 mi')
    expect(displayMileage(1000000)).toBe('1,000,000 mi')
    expect(displayMileage(42)).toBe('42 mi')
  })

  it('renders a real 0 as "0 mi", never as "not entered"', () => {
    expect(displayMileage(0)).toBe('0 mi')
    expect(displayMileage(0)).not.toBe(NOT_ENTERED)
  })

  it('rounds fractional miles to a whole number', () => {
    expect(displayMileage(123456.4)).toBe('123,456 mi')
    expect(displayMileage(123456.5)).toBe('123,457 mi')
  })

  it('never renders negative zero as "-0 mi"', () => {
    expect(displayMileage(-0)).toBe('0 mi')
    expect(displayMileage(-0.4)).toBe('0 mi')
  })

  it('renders null and undefined as "not entered"', () => {
    expect(displayMileage(null)).toBe('not entered')
    expect(displayMileage(undefined)).toBe('not entered')
  })

  it('renders NaN as "not entered"', () => {
    expect(displayMileage(NaN)).toBe('not entered')
  })

  it.each([NaN, Infinity, -Infinity])(
    'renders the non-finite value %s as "not entered"',
    (bad) => {
      expect(displayMileage(bad)).toBe(NOT_ENTERED)
      expect(displayMileage(bad)).not.toMatch(/NaN|∞/)
    },
  )
})

describe('displayDollars', () => {
  it('renders cents as whole dollars with no decimals', () => {
    expect(displayDollars(1299500)).toBe('$12,995')
    expect(displayDollars(100000000)).toBe('$1,000,000')
  })

  it('renders a negative amount as a negative whole-dollar figure', () => {
    expect(displayDollars(-50000)).toBe('-$500')
    expect(displayDollars(-1299500)).toBe('-$12,995')
  })

  it('puts an ASCII minus before the "$": no parentheses, no Unicode minus', () => {
    const rendered = displayDollars(-50000)
    expect(rendered.startsWith('-$')).toBe(true)
    expect(rendered).not.toMatch(/[()−]/)
    expect(rendered).not.toContain('$-')
  })

  it('renders NaN as "not entered"', () => {
    expect(displayDollars(NaN)).toBe('not entered')
  })

  it('renders a real 0 as "$0", never as "not entered"', () => {
    expect(displayDollars(0)).toBe('$0')
    expect(displayDollars(0)).not.toBe(NOT_ENTERED)
  })

  it('rounds sub-dollar amounts to "$0" without a negative zero', () => {
    expect(displayDollars(49)).toBe('$0')
    expect(displayDollars(-49)).toBe('$0')
    expect(displayDollars(-0)).toBe('$0')
  })

  it('rounds half-up to the nearest dollar', () => {
    expect(displayDollars(1050)).toBe('$11')
    expect(displayDollars(1049)).toBe('$10')
  })

  it.each([null, undefined, NaN, Infinity, -Infinity])(
    'renders %s as "not entered"',
    (bad) => {
      expect(displayDollars(bad)).toBe(NOT_ENTERED)
      expect(displayDollars(bad)).not.toMatch(/NaN|∞|\$/)
    },
  )

  it('never contains a decimal point for finite input', () => {
    for (const cents of [0, 1, 49, 50, 99, 1050, 12345, -12345, 1299500, 100000001]) {
      expect(displayDollars(cents)).not.toContain('.')
    }
  })

  it('rounds halves away from zero, symmetric for losses', () => {
    expect(displayDollars(250)).toBe('$3')
    expect(displayDollars(-250)).toBe('-$3')
    expect(displayDollars(-50)).toBe('-$1')
  })
})

describe('displayFrontGross', () => {
  it('always shows a minus sign for a loss, even under $1', () => {
    expect(displayFrontGross(-49)).toBe('-$0')
    expect(displayFrontGross(-1)).toBe('-$0')
    expect(displayFrontGross(-50000)).toBe('-$500')
    expect(displayFrontGross(-250)).toBe('-$3')
  })

  it('matches displayDollars for non-negative values', () => {
    expect(displayFrontGross(0)).toBe('$0')
    expect(displayFrontGross(49)).toBe('$0')
    expect(displayFrontGross(1299500)).toBe('$12,995')
  })

  it('renders missing / non-finite as not entered', () => {
    expect(displayFrontGross(null)).toBe('not entered')
    expect(displayFrontGross(undefined)).toBe(NOT_ENTERED)
    expect(displayFrontGross(NaN)).toBe(NOT_ENTERED)
  })
})

describe('pluralize', () => {
  it('uses the singular for exactly 1', () => {
    expect(pluralize(1, 'day')).toBe('1 day')
  })

  it('uses the plural for 0 and for more than 1', () => {
    expect(pluralize(0, 'day')).toBe('0 days')
    expect(pluralize(4, 'day')).toBe('4 days')
  })

  it('groups thousands', () => {
    expect(pluralize(1500, 'day')).toBe('1,500 days')
  })

  it('renders null and NaN as "not entered"', () => {
    expect(pluralize(null, 'day')).toBe('not entered')
    expect(pluralize(NaN, 'day')).toBe('not entered')
  })

  it('uses the singular for -1', () => {
    expect(pluralize(-1, 'day')).toBe('-1 day')
    expect(pluralize(-2, 'day')).toBe('-2 days')
  })

  it('never renders negative zero as "-0"', () => {
    expect(pluralize(-0, 'day')).toBe('0 days')
    expect(pluralize(-0.0001, 'day')).toBe('0 days')
  })

  it('chooses singular/plural from the rendered number, never "1 days"', () => {
    expect(pluralize(1.0001, 'day')).toBe('1 day')
    expect(pluralize(1.5, 'day')).toBe('1.5 days')
  })

  it.each([null, undefined, NaN, Infinity, -Infinity])(
    'renders %s as "not entered"',
    (bad) => {
      expect(pluralize(bad, 'day')).toBe(NOT_ENTERED)
    },
  )
})

describe('agingBucketLabel / agingBucketTone', () => {
  const cases: Array<[AgingBucket, string, AgingTone]> = [
    ['0-30', '0-30 days', 'fresh'],
    ['31-45', '31-45 days', 'amber'],
    ['46-60', '46-60 days', 'orange'],
    ['60+', '60+ days', 'red'],
  ]

  it.each(cases)('bucket %s is labelled "%s" with tone %s', (bucket, label, tone) => {
    expect(agingBucketLabel(bucket)).toBe(label)
    expect(agingBucketTone(bucket)).toBe(tone)
  })

  it('covers every bucket agingBucket() can produce', () => {
    const produced = new Set([0, 30, 31, 45, 46, 60, 61, 365].map(agingBucket))
    expect([...produced].sort()).toEqual(cases.map(([b]) => b).sort())
  })
})

describe('never invent zero', () => {
  const formatters: Array<[string, (v: null | undefined) => string]> = [
    ['displayMileage', (v) => displayMileage(v)],
    ['displayDollars', (v) => displayDollars(v)],
    ['pluralize', (v) => pluralize(v, 'day')],
  ]

  for (const [name, fmt] of formatters) {
    for (const missing of [null, undefined]) {
      it(`${name}(${String(missing)}) is exactly NOT_ENTERED, never a 0`, () => {
        const rendered = fmt(missing)
        expect(rendered).toBe(NOT_ENTERED)
        expect(rendered).not.toContain('0')
      })
    }
  }
})
