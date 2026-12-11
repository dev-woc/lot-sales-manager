import { describe, expect, it } from 'vitest'

import { NOT_ENTERED, displayValue } from '../lib/display'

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
