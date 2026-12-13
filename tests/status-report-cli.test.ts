import { execSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'

describe('scripts/status-report.mjs CLI', () => {
  it('exits with code 0', () => {
    const result = execSync('npx tsx scripts/status-report.mjs 2>/dev/null', {
      encoding: 'utf8',
    })
    expect(result).toBeTruthy()
  })

  it('prints inventory count of 9 units', () => {
    const result = execSync('npx tsx scripts/status-report.mjs 2>/dev/null', {
      encoding: 'utf8',
    })
    expect(result).toContain('Inventory: 9 units')
  })

  it('contains aging bucket lines', () => {
    const result = execSync('npx tsx scripts/status-report.mjs 2>/dev/null', {
      encoding: 'utf8',
    })
    expect(result).toContain('- 0-30:')
    expect(result).toContain('- 31-45:')
    expect(result).toContain('- 46-60:')
    expect(result).toContain('- 60+:')
  })

  it('contains not-entered per field section', () => {
    const result = execSync('npx tsx scripts/status-report.mjs 2>/dev/null', {
      encoding: 'utf8',
    })
    expect(result).toContain('Not entered (per field)')
  })

  it('contains blocking and resolved decisions', () => {
    const result = execSync('npx tsx scripts/status-report.mjs 2>/dev/null', {
      encoding: 'utf8',
    })
    expect(result).toContain('Blocking decisions')
    expect(result).toContain('Resolved')
  })

  it('has no null/undefined/NaN in output', () => {
    const result = execSync('npx tsx scripts/status-report.mjs 2>/dev/null', {
      encoding: 'utf8',
    })
    for (const bad of ['null', 'undefined', 'NaN']) {
      expect(result).not.toContain(bad)
    }
  })
})
