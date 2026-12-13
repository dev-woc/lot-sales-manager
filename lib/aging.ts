// Pure aging helpers: no I/O and no Date.now(); callers pass `asOf`.
import type { VehicleRecord } from './vehicles'
import { pluralize } from './display'

/**
 * PLACEHOLDER shared by ALL units. This is the `data-2026-12-08` photo
 * collection date, not real per-unit intake data. Replace it with real
 * per-unit intake dates once Jordan supplies them.
 */
export const PLACEHOLDER_INTAKE_DATE = '2026-12-08'

export type AgingBucket = '0-30' | '31-45' | '46-60' | '60+'

const MS_PER_DAY = 86_400_000

function utcMidnight(d: string | Date): number {
  if (typeof d === 'string') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d)
    if (!m) throw new Error(`Invalid intake date (expected YYYY-MM-DD): ${d}`)
    const [y, mo, da] = [Number(m[1]), Number(m[2]), Number(m[3])]
    const t = Date.UTC(y, mo - 1, da)
    const check = new Date(t)
    if (
      check.getUTCFullYear() !== y ||
      check.getUTCMonth() !== mo - 1 ||
      check.getUTCDate() !== da
    ) {
      throw new Error(`Invalid intake date: ${d}`)
    }
    return t
  }
  if (Number.isNaN(d.getTime())) throw new Error('Invalid date')
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
}

export function daysInInventory(intake: string | Date, asOf: Date): number {
  const diff = utcMidnight(asOf) - utcMidnight(intake)
  if (diff < 0) throw new RangeError('asOf is before intake date')
  return Math.round(diff / MS_PER_DAY)
}

export function agingBucket(days: number): AgingBucket {
  if (!Number.isInteger(days) || days < 0) {
    throw new RangeError(`days must be a non-negative integer: ${days}`)
  }
  if (days <= 30) return '0-30'
  if (days <= 45) return '31-45'
  if (days <= 60) return '46-60'
  return '60+'
}

export function vehicleAging(
  // Unused until per-unit intake dates exist; every unit shares the placeholder.
  _v: VehicleRecord,
  asOf: Date,
): { intakeDate: string; days: number; bucket: AgingBucket } {
  const days = daysInInventory(PLACEHOLDER_INTAKE_DATE, asOf)
  return { intakeDate: PLACEHOLDER_INTAKE_DATE, days, bucket: agingBucket(days) }
}

/** Thin wrapper kept for existing callers; `pluralize` is the source of truth. */
export function formatDays(n: number): string {
  return pluralize(n, 'day')
}
