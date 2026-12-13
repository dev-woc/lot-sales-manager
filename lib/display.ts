import type { AgingBucket } from './aging'

/**
 * Canonical placeholder for a value the user has not entered yet.
 *
 * Deliberately lowercase and deliberately not `"0"`.
 */
export const NOT_ENTERED = 'not entered'

/**
 * Render a value for display, never inventing data.
 *
 * Display rule: a value that was never entered (`null`, `undefined`, or the
 * empty string) renders as `NOT_ENTERED`. We must NEVER invent, derive, or
 * compute a number for a missing value -- in particular a missing value must
 * never be coerced to `0`, because `0` reads as a real, deliberate entry to the
 * operator. A genuine `0` (the number zero, or the string `'0'`) IS an entered
 * value and must render as `'0'`, not as `NOT_ENTERED`.
 *
 * Pure function: no I/O, no imports, no side effects.
 */
export function displayValue(v: unknown): string {
  if (v === null || v === undefined || v === '') {
    return NOT_ENTERED
  }
  return String(v)
}

/**
 * Render an amount in cents as USD. A missing value (`null`/`undefined`) is
 * `NOT_ENTERED`; a real `0` is a deliberate entry and renders `$0.00`.
 *
 * A non-finite number (`NaN`, `Infinity`) is also `NOT_ENTERED`: it is not an
 * amount anyone entered, and `Intl.NumberFormat` would otherwise render it as
 * `$NaN` / `$∞` -- a fabricated-looking figure, which is exactly what the
 * "never invent data" rule forbids.
 */
export function displayCents(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) {
    return NOT_ENTERED
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(v / 100)
}

/**
 * Whole-dollar USD formatter. `minimumFractionDigits: 0` must be explicit:
 * currency style defaults the minimum to 2, and min > max throws a RangeError.
 */
const WHOLE_DOLLARS = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

const GROUPED_NUMBER = new Intl.NumberFormat('en-US')

/** True when `v` is missing or non-finite, i.e. must render as `NOT_ENTERED`. */
function isMissingNumber(v: number | null | undefined): v is null | undefined {
  return v === null || v === undefined || !Number.isFinite(v)
}

/**
 * Render an odometer reading as grouped whole miles, e.g. `123,456 mi`.
 *
 * A missing value (`null`/`undefined`) or a non-finite number is
 * `NOT_ENTERED` -- never coerced to `0`. A real `0` is a deliberate entry and
 * renders `0 mi`.
 */
export function displayMileage(v: number | null | undefined): string {
  if (isMissingNumber(v)) {
    return NOT_ENTERED
  }
  // Round first, then group with the plain en-US formatter. `|| 0` normalises
  // the `-0` that Math.round yields for small negatives.
  return GROUPED_NUMBER.format(Math.round(v) || 0) + ' mi'
}

/**
 * Render an amount in cents as whole USD dollars, e.g. `$12,995`. Display
 * only: storage stays in cents. Rounds halves away from zero (so `-250` is
 * `-$3`, symmetric with `250` -> `$3`) and normalises `-0`, so a small
 * negative never renders as `-$0` (see `displayFrontGross` for losses).
 *
 * A missing value (`null`/`undefined`) or a non-finite number is
 * `NOT_ENTERED` -- never coerced to `0`. A real `0` is a deliberate entry and
 * renders `$0`.
 */
export function displayDollars(cents: number | null | undefined): string {
  if (isMissingNumber(cents)) {
    return NOT_ENTERED
  }
  const dollars = Math.sign(cents) * Math.round(Math.abs(cents) / 100) || 0
  // Format the magnitude and prepend an ASCII hyphen-minus ourselves so the
  // output is `-$500` regardless of ICU version / locale data (never `($500)`
  // accounting style, never a Unicode minus U+2212, never `$-500`).
  const magnitude = WHOLE_DOLLARS.format(Math.abs(dollars))
  return dollars < 0 ? `-${magnitude}` : magnitude
}

/**
 * Render a front gross (cents) as whole dollars, always showing a minus sign
 * for a loss. Unlike `displayDollars`, a sub-$1 loss (e.g. `-49`) renders
 * `-$0` rather than `$0`, so a value shown in loss styling never reads as a
 * non-negative figure. Missing / non-finite values are `NOT_ENTERED`.
 */
export function displayFrontGross(cents: number | null | undefined): string {
  if (isMissingNumber(cents)) {
    return NOT_ENTERED
  }
  const text = displayDollars(cents)
  if (cents < 0 && !text.startsWith('-')) {
    return `-${text}`
  }
  return text
}

/**
 * Render a count with a correctly pluralised unit, e.g. `1 day`, `4 days`.
 *
 * A missing value (`null`/`undefined`) or a non-finite number is
 * `NOT_ENTERED` -- never coerced to `0`. A real `0` renders `0 days`.
 *
 * The singular/plural choice follows the number as rendered, so a value that
 * displays as `1` (e.g. `1.0001`) reads `1 day`, never `1 days`; `-1` reads
 * `-1 day`. Negative zero (and tiny negatives that render as zero) are
 * normalised so they never render as `-0 days`.
 */
export function pluralize(n: number | null | undefined, unit: string): string {
  if (isMissingNumber(n)) {
    return NOT_ENTERED
  }
  let rendered = GROUPED_NUMBER.format(n)
  if (rendered === '-0') {
    rendered = '0'
  }
  const singular = rendered === '1' || rendered === '-1'
  return `${rendered} ${singular ? unit : unit + 's'}`
}

/** Visual tone for an aging bucket, from freshest to most stale. */
export type AgingTone = 'fresh' | 'amber' | 'orange' | 'red'

const AGING_TONES: Record<AgingBucket, AgingTone> = {
  '0-30': 'fresh',
  '31-45': 'amber',
  '46-60': 'orange',
  '60+': 'red',
}

/** Human-readable label for an aging bucket, e.g. `0-30 days`. */
export function agingBucketLabel(bucket: AgingBucket): string {
  return `${bucket} days`
}

/** Visual tone for an aging bucket: 0-30 fresh, 31-45 amber, 46-60 orange, 60+ red. */
export function agingBucketTone(bucket: AgingBucket): AgingTone {
  return AGING_TONES[bucket]
}
