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
      expect(li.querySelector('[data-field="days"]')?.textContent).toBe('3 days')
      expect(li.querySelector('[data-field="bucket"]')?.textContent).toBe('0-30')
    })
    const text = container.textContent ?? ''
    expect(text).not.toContain('$')
    expect(text).not.toContain('null')
    expect(text).not.toContain('undefined')
  })

  it.each([
    [new Date(Date.UTC(2027, 0, 22)), '45 days', '31-45'],
    [new Date(Date.UTC(2027, 1, 7)), '61 days', '60+'],
  ])('asOf %s shows %s / %s', (asOf, days, bucket) => {
    const { container } = render(<VehicleIndex vehicles={getAllVehicles()} asOf={asOf} />)
    const lis = items(container)
    expect(lis).toHaveLength(9)
    for (const li of lis) {
      expect(li.querySelector('[data-field="days"]')?.textContent).toBe(days)
      expect(li.querySelector('[data-field="bucket"]')?.textContent).toBe(bucket)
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
      expect(li.querySelector('[data-field="bucket"]')?.textContent).toBe('46-60')
    }
    vi.useRealTimers()
  })
})
