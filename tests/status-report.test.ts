import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  PRD_BLOCKING_DECISIONS,
  PRD_RESOLVED_DECISIONS,
  agingBucketCounts,
  generateStatusReport,
} from '../lib/status-report'
import { getAllVehicles } from '../lib/vehicles'
import { GET } from '../app/api/status/route'

const vehicles = getAllVehicles()
const d = (s: string) => new Date(`${s}T00:00:00Z`)
const prd = readFileSync('docs/PRD.md', 'utf8')
const report = generateStatusReport({ vehicles, asOf: d('2026-12-11') })

describe('agingBucketCounts', () => {
  it.each([
    ['2026-12-11', '0-30'],
    ['2027-01-22', '31-45'],
    ['2027-01-23', '46-60'],
    ['2027-02-07', '60+'],
  ])('%s -> all units in %s', (date, bucket) => {
    const c = agingBucketCounts(vehicles, d(date))
    expect(Object.keys(c)).toEqual(['0-30', '31-45', '46-60', '60+'])
    expect(c[bucket as keyof typeof c]).toBe(9)
    expect(Object.values(c).reduce((a, b) => a + b, 0)).toBe(vehicles.length)
  })
})

describe('generateStatusReport', () => {
  it('has inventory and bucket lines', () => {
    expect(report).toContain('Inventory: 9 units')
    expect(report).toContain('- 0-30: 9')
    expect(report).toContain('- 31-45: 0')
    expect(report).toContain('- 46-60: 0')
    expect(report).toContain('- 60+: 0')
  })
  it('quotes are verbatim PRD substrings and labels are reported', () => {
    for (const x of [...PRD_BLOCKING_DECISIONS, ...PRD_RESOLVED_DECISIONS]) {
      expect(prd).toContain(x.prdQuote)
    }
    for (const x of PRD_BLOCKING_DECISIONS) expect(report).toContain(x.label)
  })
  it('does not present settled items as blocking', () => {
    const blocking = report.split('Blocking decisions')[1].split('Resolved')[0]
    expect(blocking).not.toMatch(/Florida|Facebook|hosting/i)
  })
  it('has no tables or fabricated values', () => {
    expect(report).not.toMatch(/^\s*\|.*\|\s*$/m)
    expect(report).not.toMatch(/\|\s*:?-{3,}/)
    for (const bad of ['null', 'undefined', 'NaN', '$0']) expect(report).not.toContain(bad)
  })
})

describe('GET /api/status', () => {
  it('returns plain text report', async () => {
    const res = GET()
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toMatch(/^text\/plain/)
    const body = await res.text()
    expect(body).toContain('Inventory: 9 units')
    expect(body).toContain('Blocking decisions')
  })
})
