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

// WAY-157: responsive card grid contract.
describe('VehicleIndex card grid (WAY-157)', () => {
  const asOf = new Date(Date.UTC(2026, 11, 11))

  it('each card is a single link wrapping the thumbnail and title', () => {
    const vehicles = getAllVehicles()
    const { container } = render(<VehicleIndex vehicles={vehicles} asOf={asOf} />)
    const lis = items(container)
    expect(lis).toHaveLength(9)
    vehicles.forEach((v, i) => {
      const li = lis[i]
      const anchors = li.querySelectorAll('a')
      expect(anchors).toHaveLength(1)
      const a = anchors[0]
      expect(a.getAttribute('href')).toBe(`/vehicles/${v.folderName}`)
      expect(a.classList.contains('vehicle-card-link')).toBe(true)

      const imgs = li.querySelectorAll('img')
      expect(imgs).toHaveLength(1)
      expect(imgs[0].closest('a')).toBe(a)

      const title = li.querySelector('[data-field="title"]')
      expect(title).not.toBeNull()
      expect(a.contains(title)).toBe(true)
      expect(title?.textContent).toBe(vehicleTitle(v))

      const days = li.querySelector('[data-field="days"]')
      const bucket = li.querySelector('[data-field="bucket"]')
      expect(days).not.toBeNull()
      expect(bucket).not.toBeNull()
      expect(a.contains(days)).toBe(true)
      expect(a.contains(bucket)).toBe(true)

      expect(
        [...li.childNodes].every(
          (n) => n === a || (n.nodeType === 3 && !n.textContent?.trim()),
        ),
      ).toBe(true)
    })
  })

  it('thumbnail has explicit width/height attributes and lazy loading', () => {
    const vehicles = getAllVehicles()
    const { container } = render(<VehicleIndex vehicles={vehicles} asOf={asOf} />)
    const lis = items(container)
    expect(lis).toHaveLength(9)
    vehicles.forEach((v, i) => {
      const img = lis[i].querySelector('img')
      expect(img).not.toBeNull()
      expect(img?.getAttribute('width')).toBe('400')
      expect(img?.getAttribute('height')).toBe('300')
      expect(img?.getAttribute('loading')).toBe('lazy')
      expect(img?.classList.contains('vehicle-thumb')).toBe(true)
      expect(img?.getAttribute('alt')).toBe(`${vehicleTitle(v)} thumbnail`)
    })
  })

  it('shows labelled meta and an aging badge', () => {
    const { container } = render(<VehicleIndex vehicles={getAllVehicles()} asOf={asOf} />)
    const lis = items(container)
    expect(lis).toHaveLength(9)
    for (const li of lis) {
      expect(li.querySelector('.vehicle-card-days')?.textContent).toBe('On lot: 3 days')
      const badge = li.querySelector('.aging-badge')
      expect(badge?.textContent).toBe('0-30 days')
      expect(badge?.getAttribute('data-bucket')).toBe('0-30')
    }
  })

  it.each([
    [Date.UTC(2026, 11, 8), '0 days'],
    [Date.UTC(2026, 11, 9), '1 day'],
    [Date.UTC(2026, 11, 10), '2 days'],
    [Date.UTC(2026, 11, 11), '3 days'],
  ])('pluralizes days label at %s as %s', (ts, expected) => {
    const { container } = render(
      <VehicleIndex vehicles={getAllVehicles()} asOf={new Date(ts)} />,
    )
    const lis = items(container)
    expect(lis).toHaveLength(9)
    for (const li of lis) {
      expect(li.querySelector('[data-field="days"]')?.textContent).toBe(expected)
    }
    if (expected === '1 day') {
      expect(container.textContent ?? '').not.toContain('1 days')
    }
  })

  it('renders a labelled grid of cards inside main.inventory', () => {
    const { container } = render(<VehicleIndex vehicles={getAllVehicles()} asOf={asOf} />)
    expect(container.querySelector('ul.vehicle-grid[aria-label="Vehicles"]')).not.toBeNull()
    const lis = items(container)
    expect(lis).toHaveLength(9)
    for (const li of lis) {
      expect(li.classList.contains('vehicle-card')).toBe(true)
    }
    expect(container.querySelector('main.inventory')).not.toBeNull()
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
