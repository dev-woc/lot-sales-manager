import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { render, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import VehiclePage, { dynamic, generateStaticParams } from '../app/vehicles/[folder]/page'
import { GET } from '../app/vehicles/[folder]/photos/[filename]/route'
import { vehicleAging } from '../lib/aging'
import { agingBucketLabel, displayDollars, displayMileage, pluralize } from '../lib/display'
import { getAllVehicles, getVehicle } from '../lib/vehicles'

const CASES = [
  ['2013-honda-pilot-ex-l', '2013 Honda Pilot EX-L', 10],
  ['2008-mercedes-benz-clk350-coupe', '2008 Mercedes-Benz CLK350 Coupe', 4],
  ['2005-hyundai-santa-fe', '2005 Hyundai Santa Fe', 8],
] as const

/** Every URL an <img> may fetch: src plus each srcset candidate. */
function imgUrls(img: Element): string[] {
  return [
    img.getAttribute('src') ?? '',
    ...(img.getAttribute('srcset') ?? '')
      .split(',')
      .map((c) => c.trim().split(/\s+/)[0])
      .filter(Boolean),
  ]
}

/** Width requested by a photo URL, or null for a bare original. */
function requestedWidth(url: string): number | null {
  const w = new URL(url, 'http://localhost').searchParams.get('w')
  return w === null ? null : Number(w)
}

async function renderPage(folder: string) {
  return render(await VehiclePage({ params: Promise.resolve({ folder }) }))
}

describe('vehicle listing page', () => {
  it.each(CASES)('%s renders title and gallery', async (folder, title, n) => {
    const { container, getByText } = await renderPage(folder)
    expect(container.querySelector('h1')?.textContent).toBe(title)
    const imgs = [...container.querySelectorAll('section[aria-label="Photo gallery"] img')]
    expect(imgs).toHaveLength(n)
    imgs.forEach((img, i) => {
      const nn = String(i + 1).padStart(2, '0')
      const base = `/vehicles/${folder}/photos/${nn}.jpg`
      expect(img.getAttribute('src')).toBe(`${base}?w=300`)
      expect(img.getAttribute('srcset')).toBe(
        `${base}?w=200 200w, ${base}?w=300 300w, ${base}?w=400 400w, ${base}?w=800 800w`,
      )
      expect(img.getAttribute('sizes')).toBeTruthy()
      expect(img.getAttribute('loading')).toBe('lazy')
    })
    expect(getByText(`${n} photos`)).toBeTruthy()
  })

  it.each(CASES)('%s shows not entered for all fields', async (folder) => {
    const { container } = await renderPage(folder)
    const dds = [...container.querySelectorAll('dd[data-field]')]
    expect(dds).toHaveLength(9)
    for (const dd of dds) {
      expect(dd.textContent).toBe('not entered')
      expect(['', '0', '$0.00', '$0']).not.toContain(dd.textContent)
    }
    expect(
      container.querySelector('dd[data-field="holding_cost"]')?.textContent,
    ).toBe('not entered')
    const text = container.textContent ?? ''
    expect(text).not.toContain('$')
    expect(text).not.toMatch(/\$\s?\d/)
    expect(text).not.toContain('null')
    expect(text).not.toContain('undefined')
  })

  it.each(CASES)('%s images exist on disk', async (folder) => {
    const { container } = await renderPage(folder)
    for (const img of container.querySelectorAll('img')) {
      const filename = new URL(img.getAttribute('src')!, 'http://localhost').pathname
        .split('/')
        .pop()!
      expect(existsSync(join(process.cwd(), 'data-2026-12-08', folder, filename))).toBe(true)
    }
  })

  it.each(CASES)('%s no <img> requests an original or a width above 800', async (folder) => {
    const { container } = await renderPage(folder)
    const imgs = [...container.querySelectorAll('img')]
    expect(imgs.length).toBeGreaterThan(0)
    for (const img of imgs) {
      expect(img.getAttribute('sizes')).toBeTruthy()
      const urls = imgUrls(img)
      expect(urls.length).toBeGreaterThan(1)
      for (const url of urls) {
        const w = requestedWidth(url)
        expect(w, url).not.toBeNull()
        expect(w!, url).toBeLessThanOrEqual(800)
      }
    }
    // Lightbox (?w=1600) is closed, so nothing references it yet.
    expect(container.innerHTML).not.toContain('w=1600')
  })

  it('every hero/tile URL resolves through the photo route as a resized image', async () => {
    const folder = '2013-honda-pilot-ex-l'
    const { container } = await renderPage(folder)
    const urls = new Set(
      [container.querySelector('img.hero-img')!, container.querySelector('.gallery img')!]
        .flatMap(imgUrls),
    )
    for (const url of urls) {
      const u = new URL(url, 'http://localhost')
      const filename = u.pathname.split('/').pop()!
      const res = await GET(
        new Request(u, { headers: { accept: 'image/webp,*/*' } }),
        { params: Promise.resolve({ folder, filename }) },
      )
      expect(res.status, url).toBe(200)
      expect(res.headers.get('content-type'), url).toBe('image/webp')
      const bytes = (await res.arrayBuffer()).byteLength
      expect(bytes, url).toBeGreaterThan(0)
      expect(bytes, url).toBeLessThan(getVehicle(folder)!.photos[0].bytes)
    }
  }, 60_000)

  it.each(CASES)('%s links back to the inventory', async (folder) => {
    const { getByRole } = await renderPage(folder)
    const nav = getByRole('navigation', { name: 'Breadcrumb' })
    const link = within(nav).getByRole('link', { name: /Inventory/ })
    expect(link.getAttribute('href')).toBe('/vehicles')
  })

  it.each(CASES)('%s gallery has n named thumbnail buttons', async (folder, _title, n) => {
    const { container } = await renderPage(folder)
    const section = container.querySelector<HTMLElement>('section[aria-label="Photo gallery"]')!
    expect(section).not.toBeNull()
    expect(section.querySelectorAll('button')).toHaveLength(n)
    const buttons = within(section).getAllByRole('button', { name: /^View photo \d+ of \d+$/ })
    expect(buttons).toHaveLength(n)
    buttons.forEach((b, i) => {
      expect(b).toHaveAccessibleName(`View photo ${i + 1} of ${n}`)
    })
  })

  it.each(CASES)('%s hero photo is photo 1, outside the gallery', async (folder, title, n) => {
    const { container } = await renderPage(folder)
    const hero = container.querySelector('img.hero-img')!
    expect(hero).not.toBeNull()
    const base = `/vehicles/${folder}/photos/01.jpg`
    expect(hero.getAttribute('src')).toBe(`${base}?w=800`)
    expect(hero.getAttribute('srcset')).toBe(`${base}?w=400 400w, ${base}?w=800 800w`)
    expect(hero.getAttribute('sizes')).toBeTruthy()
    expect(hero.getAttribute('fetchpriority')).toBe('high')
    expect(hero.getAttribute('decoding')).toBe('async')
    expect(hero.getAttribute('alt')).toBe(`${title} photo 1 of ${n}`)
    expect(hero.getAttribute('loading')).toBeNull()
    expect(hero.closest('section[aria-label="Photo gallery"]')).toBeNull()
  })

  it.each(CASES)('%s key facts panel shows price, mileage, vin and on-lot', async (folder) => {
    const { getByRole } = await renderPage(folder)
    const aside = getByRole('complementary', { name: 'Key facts' })
    const facts = [...aside.querySelectorAll('dd[data-fact]')]
    expect(facts.map((dd) => dd.getAttribute('data-fact'))).toEqual([
      'price',
      'mileage',
      'vin',
      'on_lot',
    ])
    expect(aside.querySelector('dd[data-fact="price"]')?.textContent).toBe('not entered')
    expect(aside.querySelector('dd[data-fact="mileage"]')?.textContent).toBe('not entered')
    expect(aside.querySelector('dd[data-fact="vin"]')?.textContent).toBe('not entered')
    const { days, bucket } = vehicleAging(getVehicle(folder)!, new Date())
    expect(aside.querySelector('[data-fact="days"]')?.textContent).toBe(pluralize(days, 'day'))
    const badge = aside.querySelector('[data-fact="bucket"]')!
    expect(badge.textContent).toBe(agingBucketLabel(bucket))
    expect(badge.classList.contains('aging-badge')).toBe(true)
    expect(aside.querySelector('dd[data-fact="on_lot"]')?.textContent).toBe(
      `${pluralize(days, 'day')} (${agingBucketLabel(bucket)})`,
    )
    for (const dd of facts.slice(0, 3)) {
      expect(['', '0', '$0.00', '$0']).not.toContain(dd.textContent)
    }
    // Facts must not reuse data-field (other tests count exactly 9 of those).
    expect(aside.querySelectorAll('[data-field]')).toHaveLength(0)
  })

  it.each(CASES)('%s facts panel comes before the gallery', async (folder) => {
    const { container, getByRole } = await renderPage(folder)
    const aside = getByRole('complementary', { name: 'Key facts' })
    const gallery = container.querySelector('section[aria-label="Photo gallery"]')!
    expect(
      aside.compareDocumentPosition(gallery) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it.each(CASES)('%s has no inline styles on dl rows', async (folder) => {
    const { container } = await renderPage(folder)
    expect(container.querySelectorAll('dl [style]')).toHaveLength(0)
    expect(container.querySelectorAll('dl .dl-row').length).toBeGreaterThan(0)
  })

  it('rejects for an unknown folder', async () => {
    await expect(renderPage('9999-fake-car')).rejects.toThrow()
  })

  it('renders dynamically (days on lot depends on now)', () => {
    expect(dynamic).toBe('force-dynamic')
  })

  it('generateStaticParams returns all 9 folders', async () => {
    const params = await generateStaticParams()
    expect(params.map((p) => p.folder).sort()).toEqual(
      getAllVehicles().map((v) => v.folderName).sort(),
    )
    expect(params).toHaveLength(9)
  })
})

// WAY-161: pin "now" so the detail page's on-lot fact is checked against exact
// strings and tone classes, not just against the same helpers the page uses.
// 2026-12-08 is the shared placeholder intake date.
describe('vehicle page on-lot fact (pinned clock)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it.each([
    [Date.UTC(2026, 11, 9), '1 day', '0-30 days', 'fresh'],
    [Date.UTC(2026, 11, 11), '3 days', '0-30 days', 'fresh'],
    [Date.UTC(2027, 0, 22), '45 days', '31-45 days', 'amber'],
    [Date.UTC(2027, 0, 23), '46 days', '46-60 days', 'orange'],
    [Date.UTC(2027, 1, 7), '61 days', '60+ days', 'red'],
  ])('now=%s shows "%s (%s)" with the %s tone', async (now, days, label, tone) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(now))
    const { getByRole, unmount } = await renderPage('2005-hyundai-santa-fe')
    const aside = getByRole('complementary', { name: 'Key facts' })
    expect(aside.querySelector('[data-fact="days"]')?.textContent).toBe(days)
    const badge = aside.querySelector('[data-fact="bucket"]')!
    expect(badge.textContent).toBe(label)
    expect(badge.classList.contains(`aging-badge--${tone}`)).toBe(true)
    expect(badge.getAttribute('data-tone')).toBe(tone)
    expect(aside.querySelector('dd[data-fact="on_lot"]')?.textContent).toBe(`${days} (${label})`)
    unmount()
  })
})

describe('photo route', () => {
  const call = (folder: string, filename: string) =>
    GET(new Request('http://localhost/x'), {
      params: Promise.resolve({ folder, filename }),
    })

  it('serves real bytes for a manifest photo', async () => {
    const folder = '2013-honda-pilot-ex-l'
    const photo = getVehicle(folder)!.photos.find((p) => p.filename === '01.jpg')!
    const res = await call(folder, '01.jpg')
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/jpeg')
    expect((await res.arrayBuffer()).byteLength).toBe(photo.bytes)
  })

  it.each([
    ['2013-honda-pilot-ex-l', '../manifest.tsv'],
    ['..', 'manifest.tsv'],
    ['2013-honda-pilot-ex-l', '99.jpg'],
  ])('404s for %s/%s', async (folder, filename) => {
    expect((await call(folder, filename)).status).toBe(404)
  })
})

describe('displayDollars', () => {
  it.each([
    [null, 'not entered'],
    [undefined, 'not entered'],
    [0, '$0'],
    [12345, '$123'],
  ])('%s -> %s', (input, out) => {
    expect(displayDollars(input)).toBe(out)
  })
})

describe('displayMileage', () => {
  it.each([
    [null, 'not entered'],
    [undefined, 'not entered'],
    [123456, '123,456 mi'],
  ])('%s -> %s', (input, out) => {
    expect(displayMileage(input)).toBe(out)
  })
})
