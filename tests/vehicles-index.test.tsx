import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import VehicleIndex from '../app/vehicles/VehicleIndex'
import VehiclesIndexPage from '../app/vehicles/page'
import { getAllVehicles, vehicleTitle } from '../lib/vehicles'
import { formatDays } from '../lib/aging'
import { THUMB_WIDTHS, photoSrcSet, photoUrl } from '../lib/photo-src'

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
      expect(src).toBe(`/vehicles/${v.folderName}/photos/01.jpg?w=400`)
      expect(existsSync(join(process.cwd(), 'data-2026-12-08', v.folderName, '01.jpg'))).toBe(true)
      expect(li.querySelector('[data-field="days"]')?.textContent).toBe('On lot: 3 days')
      const badge = li.querySelector('[data-field="bucket"]')!
      expect(badge.textContent).toBe('0-30 days')
      expect(badge.classList.contains('aging-badge')).toBe(true)
      expect(badge.getAttribute('data-tone')).toBe('fresh')
      expect(li.textContent).toBe(`${vehicleTitle(v)}On lot: 3 days0-30 days`)
      // Bucket text is always labelled with "days"; never a bare "0-30".
      expect(li.textContent).not.toMatch(/0-30(?! days)/)
    })
    const text = container.textContent ?? ''
    expect(text).not.toContain('$')
    expect(text).not.toContain('null')
    expect(text).not.toContain('undefined')
  })

  it.each([
    // 2026-12-08 is the shared placeholder intake date.
    [new Date(Date.UTC(2026, 11, 8)), 'On lot: 0 days', '0-30 days', 'fresh'],
    [new Date(Date.UTC(2026, 11, 9)), 'On lot: 1 day', '0-30 days', 'fresh'],
    [new Date(Date.UTC(2027, 0, 22)), 'On lot: 45 days', '31-45 days', 'amber'],
    [new Date(Date.UTC(2027, 0, 23)), 'On lot: 46 days', '46-60 days', 'orange'],
    [new Date(Date.UTC(2027, 1, 7)), 'On lot: 61 days', '60+ days', 'red'],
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

  it('thumbnail has explicit width/height attributes; all but the first lazy-load', () => {
    const vehicles = getAllVehicles()
    const { container } = render(<VehicleIndex vehicles={vehicles} asOf={asOf} />)
    const lis = items(container)
    expect(lis).toHaveLength(9)
    vehicles.forEach((v, i) => {
      const img = lis[i].querySelector('img')
      expect(img).not.toBeNull()
      expect(img?.getAttribute('width')).toBe('400')
      expect(img?.getAttribute('height')).toBe('300')
      expect(img?.getAttribute('loading')).toBe(i === 0 ? null : 'lazy')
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
      expect(badge?.getAttribute('data-field')).toBe('bucket')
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
      expect(li.querySelector('[data-field="days"]')?.textContent).toBe(`On lot: ${expected}`)
    }
    if (expected === '1 day') {
      expect(container.textContent ?? '').not.toContain('1 days')
    }
  })

  it('the aging badge is a single labelled pill inside the card meta', () => {
    const { container } = render(<VehicleIndex vehicles={getAllVehicles()} asOf={asOf} />)
    for (const li of items(container)) {
      const badges = li.querySelectorAll('.aging-badge')
      expect(badges).toHaveLength(1)
      const badge = badges[0]
      expect(badge.matches('[data-field="bucket"]')).toBe(true)
      expect(badge.children).toHaveLength(0)
      expect(badge.textContent).toBe('0-30 days')
      expect(badge.closest('.vehicle-card-meta')).not.toBeNull()
      const days = li.querySelector('[data-field="days"]')!
      expect(days.closest('.vehicle-card-meta')).toBe(badge.closest('.vehicle-card-meta'))
    }
  })

  it('renders an empty-photo placeholder inside the link without crashing', () => {
    const [base, ...rest] = getAllVehicles()
    const noPhotos = { ...base, photos: [] }
    const { container } = render(
      <VehicleIndex vehicles={[noPhotos, ...rest]} asOf={asOf} />,
    )
    const lis = items(container)
    expect(lis).toHaveLength(9)
    const li = lis[0]
    const a = li.querySelector('a.vehicle-card-link')!
    expect(li.querySelectorAll('a')).toHaveLength(1)
    expect(li.querySelector('img')).toBeNull()
    const placeholder = li.querySelector('.vehicle-thumb--empty')
    expect(placeholder).not.toBeNull()
    expect(placeholder?.classList.contains('vehicle-thumb')).toBe(true)
    expect(a.contains(placeholder)).toBe(true)
    expect(li.querySelector('[data-field="title"]')?.textContent).toBe(vehicleTitle(base))
    expect(li.querySelector('.vehicle-card-days')?.textContent).toBe('On lot: 3 days')
    // Other cards are unaffected.
    for (const other of lis.slice(1)) {
      expect(other.querySelector('img')).not.toBeNull()
      expect(other.querySelector('.vehicle-thumb--empty')).toBeNull()
    }
  })

  it('uses the lowest-position photo even when photos are out of order', () => {
    const base = getAllVehicles()[0]
    const shuffled = {
      ...base,
      photos: [
        { filename: '03.jpg', bytes: 3, position: 3 },
        { filename: '02.jpg', bytes: 2, position: 2 },
        { filename: '01.jpg', bytes: 1, position: 1 },
      ],
    }
    const { container } = render(<VehicleIndex vehicles={[shuffled]} asOf={asOf} />)
    expect(container.querySelector('img')?.getAttribute('src')).toBe(
      `/vehicles/${base.folderName}/photos/01.jpg?w=400`,
    )
    // Input array must not be mutated by sorting.
    expect(shuffled.photos.map((p) => p.position)).toEqual([3, 2, 1])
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

// WAY-158: responsive thumbnails served by the resize route.
describe('VehicleIndex responsive thumbnails (WAY-158)', () => {
  const asOf = new Date(Date.UTC(2026, 11, 11))
  const imgs = () => {
    const { container } = render(<VehicleIndex vehicles={getAllVehicles()} asOf={asOf} />)
    const list = [...container.querySelectorAll('img')]
    expect(list).toHaveLength(9)
    return list
  }
  const widthOf = (url: string) => new URL(url, 'http://x').searchParams.getAll('w')
  const candidates = (srcset: string) =>
    srcset.split(',').map((c) => {
      const [url, desc] = c.trim().split(/\s+/)
      return { url, desc }
    })

  it('src requests a resized width <= 800', () => {
    for (const img of imgs()) {
      const ws = widthOf(img.getAttribute('src')!)
      expect(ws).toHaveLength(1)
      expect(Number(ws[0])).toBeGreaterThan(0)
      expect(Number(ws[0])).toBeLessThanOrEqual(800)
    }
  })

  it('srcset offers 200/300/400/800w, all with a w param, none above 800', () => {
    for (const img of imgs()) {
      const folder = img.closest('li')!.getAttribute('data-folder')
      const list = candidates(img.getAttribute('srcset') ?? '')
      expect(list.map((c) => c.desc)).toEqual(['200w', '300w', '400w', '800w'])
      for (const { url, desc } of list) {
        const ws = widthOf(url)
        expect(ws).toEqual([desc.slice(0, -1)])
        expect(Number(ws[0])).toBeLessThanOrEqual(800)
        expect(url.startsWith(`/vehicles/${folder}/photos/`)).toBe(true)
      }
    }
  })

  it('has a sizes attribute matching the card layout', () => {
    for (const img of imgs()) {
      const sizes = img.getAttribute('sizes') ?? ''
      expect(sizes).not.toBe('')
      expect(sizes).toContain('(max-width: 40rem) 112px')
    }
  })

  it('first card is high priority and not lazy; the rest are lazy', () => {
    const [first, ...rest] = imgs()
    expect(first.getAttribute('fetchpriority')).toBe('high')
    expect(first.getAttribute('loading')).toBeNull()
    for (const img of rest) {
      expect(img.getAttribute('loading')).toBe('lazy')
      expect(img.getAttribute('fetchpriority')).toBeNull()
    }
  })

  it('never references the bare original', () => {
    for (const img of imgs()) {
      const urls = [
        img.getAttribute('src')!,
        ...candidates(img.getAttribute('srcset') ?? '').map((c) => c.url),
      ]
      for (const url of urls) {
        expect(url).toMatch(/\?w=\d+$/)
        expect(url.endsWith('.jpg')).toBe(false)
      }
    }
  })
})

describe('photo-src helpers', () => {
  it('builds route URLs and srcsets', () => {
    expect(photoUrl('a', '01.jpg')).toBe('/vehicles/a/photos/01.jpg')
    expect(photoUrl('a', '01.jpg', 300)).toBe('/vehicles/a/photos/01.jpg?w=300')
    expect(photoSrcSet('a', '01.jpg', [200, 400])).toBe(
      '/vehicles/a/photos/01.jpg?w=200 200w, /vehicles/a/photos/01.jpg?w=400 400w',
    )
    expect(Math.max(...THUMB_WIDTHS)).toBe(800)
  })
})

describe('formatDays', () => {
  it.each([
    [0, '0 days'],
    [1, '1 day'],
    [2, '2 days'],
    [45, '45 days'],
  ])('formatDays(%i) -> %s', (n, expected) => {
    expect(formatDays(n)).toBe(expected)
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
      expect(li.querySelector('[data-field="days"]')?.textContent).toBe('On lot: 46 days')
    }
    vi.useRealTimers()
  })
})
