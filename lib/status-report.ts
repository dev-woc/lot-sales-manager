// Pure status-report formatter: no Date.now(), no file I/O. Callers pass `asOf`.
import { PLACEHOLDER_INTAKE_DATE, vehicleAging } from './aging'
import type { AgingBucket } from './aging'
import { NOT_ENTERED } from './display'
import { allInCostCents } from './margin'
import type { CostInputs } from './margin'
import type { VehicleRecord } from './vehicles'

export type PrdDecision = { id: string; label: string; prdQuote: string }

/** Still-open items. Quotes are copied verbatim from docs/PRD.md. */
export const PRD_BLOCKING_DECISIONS: PrdDecision[] = [
  {
    id: 'fl-license-class',
    label: 'FL dealer license class (PRD §3.1, OPEN LEGAL-RISK FLAG)',
    prdQuote: 'Dealer license type itself is still',
  },
  {
    id: 'lot-size-price-band',
    label: 'Lot size / price band (PRD §3.3, defaults kept)',
    prdQuote: 'Lot size and typical price band: **not sure**',
  },
  {
    id: 'per-unit-details',
    label: 'Per-unit VIN/mileage/price/condition/cost not supplied (PRD §4/§7)',
    prdQuote: 'all TBD',
  },
  {
    id: 'dealer-name-role',
    label: 'Dealer name/role (PRD §2)',
    prdQuote: 'name/role not yet given',
  },
]

/** Settled items from Jordan's 2026-12-11 answers. */
export const PRD_RESOLVED_DECISIONS: PrdDecision[] = [
  { id: 'state', label: 'State: Florida', prdQuote: '**Florida**' },
  { id: 'channel-scope', label: 'Retail + wholesale', prdQuote: '**both**' },
  {
    id: 'listings-channel',
    label: 'Channel: Facebook Marketplace',
    prdQuote: '**Facebook Marketplace**',
  },
  {
    id: 'hosting',
    label: 'Hosting: Vercel + Neon approved',
    prdQuote: "Vercel + Neon on Jordan's dev-woc account approved",
  },
]

const BUCKETS: AgingBucket[] = ['0-30', '31-45', '46-60', '60+']

export function agingBucketCounts(
  vehicles: VehicleRecord[],
  asOf: Date,
): Record<AgingBucket, number> {
  const counts: Record<AgingBucket, number> = { '0-30': 0, '31-45': 0, '46-60': 0, '60+': 0 }
  for (const v of vehicles) counts[vehicleAging(v, asOf).bucket] += 1
  return counts
}

/** Fields the status report tracks; loose types so a real `0` can be tested. */
export type FieldEntryInput = CostInputs & {
  vin: unknown
  mileage: unknown
  price_cents: unknown
  condition_notes: unknown
}

export type FieldEntryCount = { field: string; entered: number; notEntered: number }

// Same rule as displayValue in lib/display.ts: null/undefined/'' are missing,
// a real 0 is an entered value.
function hasValue(v: unknown): boolean {
  return v !== null && v !== undefined && v !== ''
}

const TRACKED_FIELDS: { field: string; isEntered: (v: FieldEntryInput) => boolean }[] = [
  { field: 'VIN', isEntered: (v) => hasValue(v.vin) },
  { field: 'Mileage', isEntered: (v) => hasValue(v.mileage) },
  { field: 'Price', isEntered: (v) => hasValue(v.price_cents) },
  { field: 'Cost (all-in)', isEntered: (v) => allInCostCents(v) !== null },
  { field: 'Condition', isEntered: (v) => hasValue(v.condition_notes) },
]

export function fieldEntryCounts(vehicles: FieldEntryInput[]): FieldEntryCount[] {
  return TRACKED_FIELDS.map(({ field, isEntered }) => {
    const entered = vehicles.filter(isEntered).length
    return { field, entered, notEntered: vehicles.length - entered }
  })
}

export const PRODUCTION_URL = 'https://lot-sales-manager.vercel.app'

export type DeployStatus = { deployed: true; url: string; source: 'vercel-env' | 'recorded' }

/**
 * Env is passed in by the caller (this module never reads process.env).
 * VERCEL_PROJECT_PRODUCTION_URL is set even in previews, so it is only trusted
 * together with VERCEL_ENV === 'production'.
 * Source: https://vercel.com/docs/environment-variables/system-environment-variables
 */
export function deployStatusFromEnv(env: Record<string, string | undefined>): DeployStatus {
  if (env.VERCEL_ENV === 'production' && env.VERCEL_PROJECT_PRODUCTION_URL) {
    return { deployed: true, url: env.VERCEL_PROJECT_PRODUCTION_URL, source: 'vercel-env' }
  }
  return { deployed: true, url: PRODUCTION_URL.replace(/^https:\/\//, ''), source: 'recorded' }
}

export function generateStatusReport({
  vehicles,
  asOf,
  deploy = deployStatusFromEnv({}),
}: {
  vehicles: VehicleRecord[]
  asOf: Date
  deploy?: DeployStatus
}): string {
  const n = vehicles.length
  const counts = agingBucketCounts(vehicles, asOf)
  const priced = vehicles.filter((v) => v.price_cents !== null && v.price_cents !== undefined).length
  const costed = vehicles.filter((v) => allInCostCents(v) !== null).length
  const photos = vehicles.reduce((sum, v) => sum + v.photos.length, 0)
  const lines = [
    `**Lot Sales Manager status — ${asOf.toISOString().slice(0, 10)}**`,
    `Inventory: ${n} units`,
    `Aging (intake date placeholder ${PLACEHOLDER_INTAKE_DATE} for all units):`,
    ...BUCKETS.map((b) => `- ${b}: ${counts[b]}`),
    'Pipeline:',
    `- listing pages built ${n}/${n}`,
    `- price entered ${priced}/${n}`,
    `- cost entered ${costed}/${n}`,
    `- deployed: yes (${deploy.url})` +
      (deploy.source === 'vercel-env'
        ? ' — live (Vercel production env)'
        : ' — recorded 2026-12-12 (PR #7, WAY-132); not live-checked'),
    'Real numbers (from data):',
    `- units: ${n}`,
    `- aging buckets: ${BUCKETS.map((b) => `${b} ${counts[b]}`).join(', ')}`,
    `- photos: ${photos} across ${n} units`,
    'Not entered (per field):',
    ...fieldEntryCounts(vehicles).map(
      (f) => `- ${f.field}: ${NOT_ENTERED} for ${f.notEntered}/${n} units (entered ${f.entered}/${n})`,
    ),
    'Blocking decisions (TBD Jordan):',
    ...PRD_BLOCKING_DECISIONS.map((d) => `- ${d.label}`),
    'Resolved (PRD §3, 2026-12-11):',
    PRD_RESOLVED_DECISIONS.map((d) => d.label).join(', '),
    'Next actions:',
    '1. Jordan supplies per-unit VIN/mileage/price/cost',
    '2. Confirm FL dealer license class with an attorney / FL DHSMV',
    '3. Jordan supplies dealer name/role',
  ]
  return lines.join('\n') + '\n'
}
