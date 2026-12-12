import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import VehicleIndex from '../app/vehicles/VehicleIndex'
import VehiclesIndexPage from '../app/vehicles/page'
import { getAllVehicles, vehicleTitle } from '../lib/vehicles'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const items = (c: HTMLElement) => [...c.querySelectorAll('li[data-folder]')]

describe('VehicleIndex', () => {
  it('lists all 9 vehicles with title, link, thumbnail, days and bucket', () => {
    const vehicles = getAllVehicles()
    const { container } = render(
      <VehicleIndex vehicles={vehicles} asOf={new Date(Date.UTC(2026, 11, 11))} />,
    )
    const lis = items(container)
    expect(lis).toHaveLength(9)
    vehicles.forEach((v, i) => {
      const li = lis[i]
      expect(li.getAttribute('data-folder')).toBe(v.folderName)
      expect(li.textContent).toContain(vehicleTitle(v))
      expect(li.querySelector('a')?.getAttribute('href')).toBe(`/vehicles/${v.folderName}`)
      const src = li.querySelector('img')?.getAttribute('src') ?? ''
      expect(src).toBe(`/vehicles/${v.folderName}/photos/01.jpg`)
      expect(existsSync(join(process.cwd(), 'data-2026-12-08', v.folderName, '01.jpg'))).toBe(true)
      expect(li.querySelector('[data-field="days"]')?.textContent).toBe('On lot 3 days')
      const badge = li.querySelector('[data-field="bucket"]')!
      expect(badge.textContent).toBe('0-30 days')
      expect(badge.classList.contains('aging-badge')).toBe(true)
      expect(badge.getAttribute('data-tone')).toBe('fresh')
      expect(li.textContent).toBe(`${vehicleTitle(v)} · On lot 3 days · 0-30 days`)
    })
    const text = container.textContent ?? ''
    expect(text).not.toContain('$')
    expect(text).not.toContain('null')
    expect(text).not.toContain('undefined')
  })

  it.each([
    // 2026-12-08 is the shared placeholder intake date.
    [new Date(Date.UTC(2026, 11, 8)), 'On lot 0 days', '0-30 days', 'fresh'],
    [new Date(Date.UTC(2026, 11, 9)), 'On lot 1 day', '0-30 days', 'fresh'],
    [new Date(Date.UTC(2027, 0, 22)), 'On lot 45 days', '31-45 days', 'amber'],
    [new Date(Date.UTC(2027, 0, 23)), 'On lot 46 days', '46-60 days', 'orange'],
    [new Date(Date.UTC(2027, 1, 7)), 'On lot 61 days', '60+ days', 'red'],
  ])('asOf %s shows %s / %s', (asOf, days, bucket, tone) => {
    const { container } = render(<VehicleIndex vehicles={getAllVehicles()} asOf={asOf} />)
    const lis = items(container)
    expect(lis).toHaveLength(9)
    for (const li of lis) {
      expect(li.querySelector('[data-field="days"]')?.textContent).toBe(days)
      const badge = li.querySelector('[data-field="bucket"]')!
      expect(badge.textContent).toBe(bucket)
      expect(badge.classList.contains('aging-badge')).toBe(true)
      expect(badge.classList.contains(`aging-badge--${tone}`)).toBe(true)
      expect(badge.getAttribute('data-tone')).toBe(tone)
    }
  })
})

describe('/vehicles page', () => {
  it('computes aging from the current time', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(Date.UTC(2027, 0, 23)))
    const { container } = render(<VehiclesIndexPage />)
    const lis = items(container)
    expect(lis).toHaveLength(9)
    for (const li of lis) {
      expect(li.querySelector('[data-field="bucket"]')?.textContent).toBe('46-60 days')
      expect(li.querySelector('[data-field="days"]')?.textContent).toBe('On lot 46 days')
    }
    vi.useRealTimers()
  })
})
