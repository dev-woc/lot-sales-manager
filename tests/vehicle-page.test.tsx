import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import VehiclePage, { generateStaticParams } from '../app/vehicles/[folder]/page'
import { GET } from '../app/vehicles/[folder]/photos/[filename]/route'
import { displayCents } from '../lib/display'
import { getAllVehicles, getVehicle } from '../lib/vehicles'

// Must track the .gallery column breakpoints in app/globals.css (WAY-158).
const GALLERY_SIZES_EXPECTED =
  '(max-width: 447px) calc(100vw - 3rem), ' +
  '(max-width: 639px) calc((100vw - 3.5rem) / 2), ' +
  '(max-width: 815px) calc((100vw - 4rem) / 3), ' +
  '251px'

const CASES = [
  ['2013-honda-pilot-ex-l', '2013 Honda Pilot EX-L', 10],
  ['2008-mercedes-benz-clk350-coupe', '2008 Mercedes-Benz CLK350 Coupe', 4],
  ['2005-hyundai-santa-fe', '2005 Hyundai Santa Fe', 8],
] as const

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
      expect(img.getAttribute('src')).toBe(`/vehicles/${folder}/photos/${nn}.jpg?w=400`)
    })
    expect(getByText(`${n} photos`)).toBeTruthy()
  })

  it.each(CASES)('%s gallery requests resized derivatives only', async (folder, title, n) => {
    const { container } = await renderPage(folder)
    const imgs = [...container.querySelectorAll('section[aria-label="Photo gallery"] img')]
    expect(imgs).toHaveLength(n)
    imgs.forEach((img, i) => {
      const nn = String(i + 1).padStart(2, '0')
      const base = `/vehicles/${folder}/photos/${nn}.jpg`
      const srcset = img.getAttribute('srcset') ?? ''
      expect(srcset).toBe(
        `${base}?w=300 300w, ${base}?w=400 400w, ${base}?w=800 800w`,
      )
      for (const candidate of srcset.split(',')) {
        const url = candidate.trim().split(/\s+/)[0]
        expect(url).toMatch(/\?w=(200|300|400|800)$/)
      }
      expect(img.getAttribute('src')).toMatch(/\?w=(200|300|400|800)$/)
      expect(img.getAttribute('src')).not.toContain('1600')
      expect(srcset).not.toContain('1600')
      expect(img.getAttribute('sizes')).toBe(GALLERY_SIZES_EXPECTED)
      expect(img.getAttribute('decoding')).toBe('async')
      expect(img.getAttribute('alt')).toBe(`${title} photo ${i + 1} of ${n}`)
      if (i === 0) {
        expect(img.getAttribute('fetchpriority')).toBe('high')
        expect(img.hasAttribute('loading')).toBe(false)
      } else {
        expect(img.getAttribute('loading')).toBe('lazy')
        expect(img.hasAttribute('fetchpriority')).toBe(false)
      }
      const link = img.closest('a')
      expect(link).not.toBeNull()
      expect(link!.getAttribute('href')).toBe(`${base}?w=1600`)
      expect(link!.getAttribute('href')).toMatch(/\?w=1600$/)
      expect(link!.getAttribute('aria-label')).toBe(`View full size photo ${i + 1} of ${n}`)
    })
  })

  it.each(CASES)('%s shows not entered for all fields', async (folder) => {
    const { container } = await renderPage(folder)
    const dds = [...container.querySelectorAll('dd[data-field]')]
    expect(dds).toHaveLength(9)
    for (const dd of dds) {
      expect(dd.textContent).toBe('not entered')
      expect(['', '0', '$0.00']).not.toContain(dd.textContent)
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

  it.each(CASES)('%s no <img> requests the original or 1600px', async (folder) => {
    const { container } = await renderPage(folder)
    const imgs = [...container.querySelectorAll('img')]
    expect(imgs.length).toBeGreaterThan(0)
    for (const img of imgs) {
      const urls = [
        img.getAttribute('src') ?? '',
        ...(img.getAttribute('srcset') ?? '')
          .split(',')
          .map((c) => c.trim().split(/\s+/)[0]),
      ]
      for (const url of urls) expect(url).toMatch(/\?w=(200|300|400|800)$/)
    }
  })

  it.each(CASES)('%s images exist on disk', async (folder) => {
    const { container } = await renderPage(folder)
    for (const img of container.querySelectorAll('img')) {
      const filename = img.getAttribute('src')!.split('?')[0].split('/').pop()!
      expect(existsSync(join(process.cwd(), 'data-2026-12-08', folder, filename))).toBe(true)
    }
  })

  it('rejects for an unknown folder', async () => {
    await expect(renderPage('9999-fake-car')).rejects.toThrow()
  })

  it('generateStaticParams returns all 9 folders', async () => {
    const params = await generateStaticParams()
    expect(params.map((p) => p.folder).sort()).toEqual(
      getAllVehicles().map((v) => v.folderName).sort(),
    )
    expect(params).toHaveLength(9)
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

describe('displayCents', () => {
  it.each([
    [null, 'not entered'],
    [undefined, 'not entered'],
    [0, '$0.00'],
    [12345, '$123.45'],
  ])('%s -> %s', (input, out) => {
    expect(displayCents(input)).toBe(out)
  })
})
