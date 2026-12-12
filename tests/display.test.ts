import { describe, expect, it } from 'vitest'

import { NOT_ENTERED, displayCents, displayValue } from '../lib/display'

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
