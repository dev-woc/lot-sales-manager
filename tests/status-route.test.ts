import { describe, expect, it } from 'vitest'
import { GET } from '../app/api/status/route'

describe('GET /api/status', () => {
  it('returns 200 with text/plain content type', () => {
    const res = GET()
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toMatch(/^text\/plain/)
  })

  it('contains inventory count', async () => {
    const body = await GET().text()
    expect(body).toContain('Inventory: 9 units')
  })

  it('contains blocking decisions section', async () => {
    const body = await GET().text()
    expect(body).toContain('Blocking decisions')
  })

  it('contains not-entered per field section', async () => {
    const body = await GET().text()
    expect(body).toContain('Not entered (per field)')
  })

  it('contains resolved decisions and next actions', async () => {
    const body = await GET().text()
    expect(body).toContain('Resolved (PRD §3, 2026-12-11)')
    expect(body).toContain('Next actions:')
  })

  it('has no null/undefined/NaN in the body', async () => {
    const body = await GET().text()
    for (const bad of ['null', 'undefined', 'NaN']) {
      expect(body).not.toContain(bad)
    }
  })
})
