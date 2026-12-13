// @vitest-environment node
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { GET } from '../app/vehicles/[folder]/photos/[filename]/route'
import { getPhotoPath, getVehicle, getAllVehicles } from '../lib/vehicles'
import {
  PHOTO_CACHE_CONTROL,
  PHOTO_CDN_CACHE_CONTROL,
  PHOTO_CDN_CACHE_HEADER,
  PHOTO_WIDTHS,
  parsePhotoWidth,
  pickPhotoFormat,
} from '../lib/photo-resize'

const FOLDER = '2013-honda-pilot-ex-l'

/** Error responses must never be long-cached by the browser or the CDN. */
function expectNoLongCache(res: Response) {
  expect(res.headers.get('cache-control') ?? '').not.toMatch(/max-age|immutable/)
  expect(res.headers.get(PHOTO_CDN_CACHE_HEADER)).toBeNull()
  expect(res.headers.get('cdn-cache-control')).toBeNull()
}

function call(
  query: string,
  { folder = FOLDER, filename = '01.jpg', accept }: { folder?: string; filename?: string; accept?: string } = {},
) {
  return GET(
    new Request(`http://localhost/x${query}`, accept ? { headers: { accept } } : undefined),
    { params: Promise.resolve({ folder, filename }) },
  )
}

async function body(res: Response): Promise<Buffer> {
  return Buffer.from(await res.arrayBuffer())
}

describe('photo route ?w= resize', () => {
  it('serves a small webp when Accept lists image/webp', async () => {
    const res = await call('?w=400', { accept: 'image/webp,*/*' })
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/webp')
    expect(res.headers.get('vary')).toMatch(/accept/i)
    expect(res.headers.get('cache-control')).toContain('immutable')
    const buf = await body(res)
    expect(buf.byteLength).toBeLessThan(150_000)
    const meta = await sharp(buf).metadata()
    expect(meta.format).toBe('webp')
    expect(meta.width).toBeLessThanOrEqual(400)
  })

  it('falls back to jpeg without an Accept header', async () => {
    const res = await call('?w=800')
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/jpeg')
    expect(res.headers.get('vary')).toMatch(/accept/i)
    const meta = await sharp(await body(res)).metadata()
    expect(meta.format).toBe('jpeg')
    expect(meta.width).toBeLessThanOrEqual(800)
  })

  it('w=1600 is at most 1600 wide', async () => {
    const res = await call('?w=1600', { accept: 'image/webp' })
    expect(res.status).toBe(200)
    const meta = await sharp(await body(res)).metadata()
    expect(meta.width).toBeLessThanOrEqual(1600)
  })

  it('w=300 returns a 200 at most 300 wide', async () => {
    const res = await call('?w=300', { accept: 'image/webp' })
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/webp')
    const meta = await sharp(await body(res)).metadata()
    expect(meta.width).toBeLessThanOrEqual(300)
    expect(meta.width).toBeGreaterThan(200)
  })

  it.each(['abc', '500', '0', '5000', '400.5', '', '+400', ' 400', '0400', '0300', '+300', '300 ', '3e2'])(
    '400s for w=%j',
    async (w) => {
      const res = await call(`?w=${encodeURIComponent(w)}`)
      expect(res.status).toBe(400)
      expectNoLongCache(res)
    },
  )

  it('400s for a repeated w', async () => {
    const res = await call('?w=400&w=800')
    expect(res.status).toBe(400)
    expectNoLongCache(res)
  })

  it.each([
    [FOLDER, '../manifest.tsv'],
    ['..', 'manifest.tsv'],
    [FOLDER, '99.jpg'],
  ])('404s for %s/%s with and without ?w=400', async (folder, filename) => {
    for (const q of ['', '?w=400', '?w=300', '?w=abc']) {
      // '?w=abc' also proves the manifest check runs before width validation
      const res = await call(q, { folder, filename })
      expect(res.status).toBe(404)
      expectNoLongCache(res)
    }
  })

  it('without w returns the original bytes unchanged', async () => {
    const photo = getVehicle(FOLDER)!.photos.find((p) => p.filename === '01.jpg')!
    const res = await call('', { accept: 'image/webp' })
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/jpeg')
    expect((await body(res)).byteLength).toBe(photo.bytes)
  })
})

describe('photo route streamed originals (no w)', () => {
  // Largest original in the manifest (by the `bytes` column): the one most at
  // risk of Vercel's 4.5 MB non-streamed response limit.
  const largest = getAllVehicles()
    .flatMap((v) => v.photos.map((p) => ({ folder: v.folderName, filename: p.filename, bytes: p.bytes })))
    .reduce((a, b) => (b.bytes > a.bytes ? b : a))

  it.each([
    ['01.jpg of ' + FOLDER, FOLDER, '01.jpg'],
    ['largest manifest photo', largest.folder, largest.filename],
  ])('%s is streamed byte-identical with content-length', async (_label, folder, filename) => {
    const onDisk = readFileSync(getPhotoPath(folder, filename)!)
    const res = await call('', { folder, filename, accept: 'image/webp' })
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/jpeg')
    expect(res.headers.get('content-length')).toBe(String(onDisk.byteLength))
    expect(res.headers.get('vary')).toBeNull()
    expect(res.body).toBeInstanceOf(ReadableStream)
    expect((await body(res)).equals(onDisk)).toBe(true)
  })

  it('the largest photo is over the 4.5 MB buffered-response limit', () => {
    // Guards the reason for streaming; if this ever fails the data changed.
    expect(largest.bytes).toBeGreaterThan(4.5 * 1024 * 1024)
  })
})

describe('photo route cache headers', () => {
  it.each([
    ['?w=200', 'image/webp'],
    ['?w=300', undefined],
    ['?w=800', 'image/webp'],
  ])('resized %s (accept %s) is browser- and CDN-cacheable', async (q, accept) => {
    const res = await call(q, { accept })
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe(PHOTO_CACHE_CONTROL)
    expect(res.headers.get(PHOTO_CDN_CACHE_HEADER)).toBe(PHOTO_CDN_CACHE_CONTROL)
    expect(res.headers.get('vary')).toBe('Accept')
  })

  it('original (no w) is browser- and CDN-cacheable', async () => {
    const res = await call('')
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe(PHOTO_CACHE_CONTROL)
    expect(res.headers.get(PHOTO_CDN_CACHE_HEADER)).toBe(PHOTO_CDN_CACHE_CONTROL)
  })

  it('header values are what Vercel needs to cache for a year', () => {
    expect(PHOTO_CACHE_CONTROL).toBe('public, max-age=31536000, immutable')
    expect(PHOTO_CDN_CACHE_HEADER).toBe('Vercel-CDN-Cache-Control')
    expect(PHOTO_CDN_CACHE_CONTROL).toBe('max-age=31536000')
  })
})

describe('parsePhotoWidth', () => {
  it('returns null when absent', () => {
    expect(parsePhotoWidth(null)).toBeNull()
  })
  it('widths are exactly 200/300/400/800/1600', () => {
    expect(PHOTO_WIDTHS).toEqual([200, 300, 400, 800, 1600])
  })
  it.each([200, 300, 400, 800, 1600].map((w) => [w]))('accepts %d', (w) => {
    expect(parsePhotoWidth(String(w))).toBe(w)
  })
  it.each([
    '', 'abc', '500', '0', '5000', '400.5', '-400', '+400', ' 400', '400 ', '0400', '4e2',
    '0300', '+300', '300 ', ' 300', '3e2', '300.0', '-300',
  ])(
    'rejects %j',
    (raw) => {
      expect(parsePhotoWidth(raw)).toBe('invalid')
    },
  )
})

describe('pickPhotoFormat', () => {
  it.each([
    [null, 'jpeg'],
    ['', 'jpeg'],
    ['*/*', 'jpeg'],
    ['image/avif,image/webp,*/*', 'webp'],
    ['image/webp;q=0.8', 'webp'],
    ['image/webp;q=0', 'jpeg'],
    ['IMAGE/WEBP', 'webp'],
  ] as const)('%j -> %s', (accept, fmt) => {
    expect(pickPhotoFormat(accept)).toBe(fmt)
  })
})
