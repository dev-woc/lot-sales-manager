import { describe, expect, it } from 'vitest'
import {
  PLACEHOLDER_INTAKE_DATE,
  agingBucket,
  daysInInventory,
} from '../lib/aging'

const utc = (y: number, m: number, d: number, h = 0, min = 0) =>
  new Date(Date.UTC(y, m - 1, d, h, min))

describe('daysInInventory', () => {
  it.each([
    [utc(2026, 12, 8), 0],
    [utc(2027, 1, 7), 30],
    [utc(2027, 1, 8), 31],
    [utc(2027, 1, 22), 45],
    [utc(2027, 1, 23), 46],
    [utc(2027, 2, 6), 60],
    [utc(2027, 2, 7), 61],
    [utc(2027, 4, 7), 120],
  ])('asOf %s -> %i days', (asOf, expected) => {
    expect(daysInInventory('2026-12-08', asOf)).toBe(expected)
  })

  it('counts whole days when asOf has a time of day', () => {
    expect(daysInInventory('2026-12-08', utc(2026, 12, 11, 23, 59))).toBe(3)
  })

  it('throws when asOf is before intake', () => {
    expect(() => daysInInventory('2026-12-08', utc(2026, 12, 7))).toThrow(RangeError)
  })

  it('throws on a malformed intake string', () => {
    expect(() => daysInInventory('12/08/2026', utc(2026, 12, 9))).toThrow()
  })
})

describe('agingBucket', () => {
  it.each([
    [0, '0-30'],
    [30, '0-30'],
    [31, '31-45'],
    [45, '31-45'],
    [46, '46-60'],
    [60, '46-60'],
    [61, '60+'],
    [365, '60+'],
  ])('%i -> %s', (days, bucket) => {
    expect(agingBucket(days)).toBe(bucket)
  })

  it('throws on negative or non-integer days', () => {
    expect(() => agingBucket(-1)).toThrow()
    expect(() => agingBucket(1.5)).toThrow()
  })
})

describe('placeholder', () => {
  it('is the shared data-2026-12-08 date', () => {
    expect(PLACEHOLDER_INTAKE_DATE).toBe('2026-12-08')
  })
})
