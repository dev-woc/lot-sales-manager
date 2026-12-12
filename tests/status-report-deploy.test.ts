import { describe, expect, it } from 'vitest'
import { deployStatusFromEnv, generateStatusReport } from '../lib/status-report'
import { getAllVehicles } from '../lib/vehicles'
import { GET } from '../app/api/status/route'

const vehicles = getAllVehicles()
const asOf = new Date('2026-12-12T00:00:00Z')
const report = generateStatusReport({ vehicles, asOf })

describe('deploy status line', () => {
  it('default report shows recorded deployment', () => {
    expect(report).toContain('- deployed: yes (lot-sales-manager.vercel.app)')
    expect(report).toContain('recorded 2026-12-12 (PR #7, WAY-132); not live-checked')
  })

  it('has no stale deploy text', () => {
    expect(report).not.toMatch(/not yet/i)
    expect(report).not.toMatch(/milestone 7/i)
    expect(report).not.toMatch(/Deploy to Vercel/i)
  })

  it('uses Vercel production env when present', () => {
    const deploy = deployStatusFromEnv({
      VERCEL_ENV: 'production',
      VERCEL_PROJECT_PRODUCTION_URL: 'x.example.com',
    })
    expect(deploy.source).toBe('vercel-env')
    expect(deploy.url).toBe('x.example.com')
    const r = generateStatusReport({ vehicles, asOf, deploy })
    expect(r).toContain('- deployed: yes (x.example.com)')
    expect(r).toContain('live (Vercel production env)')
  })

  it('falls back to recorded for preview or empty env', () => {
    expect(
      deployStatusFromEnv({ VERCEL_ENV: 'preview', VERCEL_PROJECT_PRODUCTION_URL: 'x' }).source,
    ).toBe('recorded')
    expect(deployStatusFromEnv({}).source).toBe('recorded')
  })
})

describe('next actions and format', () => {
  it('lists the real next actions', () => {
    const section = report.slice(report.indexOf('Next actions:'))
    expect(section).toContain('VIN/mileage/price/cost')
    expect(section).toContain('FL dealer license class')
  })

  it('GET body does not say not yet', async () => {
    const body = await GET().text()
    expect(body).not.toMatch(/not yet/i)
  })

  it('has no tables or null/undefined/NaN', () => {
    expect(report).not.toMatch(/^\s*\|.*\|\s*$/m)
    expect(report).not.toMatch(/null|undefined|NaN/)
  })
})
