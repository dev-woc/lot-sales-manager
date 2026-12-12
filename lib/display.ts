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
