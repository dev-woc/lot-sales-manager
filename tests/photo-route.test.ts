// @vitest-environment node
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { GET } from '../app/vehicles/[folder]/photos/[filename]/route'
import { getVehicle } from '../lib/vehicles'
import { PHOTO_WIDTHS, parsePhotoWidth, pickPhotoFormat } from '../lib/photo-resize'

const FOLDER = '2013-honda-pilot-ex-l'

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

  it.each(['abc', '300', '0', '5000', '400.5', '', '+400', ' 400', '0400'])(
    '400s for w=%j',
    async (w) => {
      expect((await call(`?w=${encodeURIComponent(w)}`)).status).toBe(400)
    },
  )

  it('400s for a repeated w', async () => {
    expect((await call('?w=400&w=800')).status).toBe(400)
  })

  it.each([
    [FOLDER, '../manifest.tsv'],
    ['..', 'manifest.tsv'],
    [FOLDER, '99.jpg'],
  ])('404s for %s/%s with and without ?w=400', async (folder, filename) => {
    expect((await call('', { folder, filename })).status).toBe(404)
    expect((await call('?w=400', { folder, filename })).status).toBe(404)
    // manifest check runs before width validation
    expect((await call('?w=abc', { folder, filename })).status).toBe(404)
  })

  it('without w returns the original bytes unchanged', async () => {
    const photo = getVehicle(FOLDER)!.photos.find((p) => p.filename === '01.jpg')!
    const res = await call('', { accept: 'image/webp' })
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/jpeg')
    expect((await body(res)).byteLength).toBe(photo.bytes)
  })
})

describe('parsePhotoWidth', () => {
  it('returns null when absent', () => {
    expect(parsePhotoWidth(null)).toBeNull()
  })
  it.each(PHOTO_WIDTHS.map((w) => [w]))('accepts %d', (w) => {
    expect(parsePhotoWidth(String(w))).toBe(w)
  })
  it.each(['', 'abc', '300', '0', '5000', '400.5', '-400', '+400', ' 400', '400 ', '0400', '4e2'])(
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
