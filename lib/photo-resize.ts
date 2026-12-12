// On-the-fly photo downsizing for the photo route (WAY-158).
// sharp resize options: https://sharp.pixelplumbing.com/api-resize
import sharp from 'sharp'

/**
 * The only widths the photo route will produce (bounded cache keys / CPU).
 * 300 exists so ~192px gallery tiles (440/640px viewports) get a candidate
 * within 2x of their rendered width (400/192 = 2.08 was too big).
 */
export const PHOTO_WIDTHS = [200, 300, 400, 800, 1600] as const
export type PhotoWidth = (typeof PHOTO_WIDTHS)[number]

export type PhotoFormat = 'webp' | 'jpeg'

/** Browser cache: one year, never revalidate (URLs are content-stable). */
export const PHOTO_CACHE_CONTROL = 'public, max-age=31536000, immutable'

/**
 * Vercel CDN caching for the photo Function responses.
 * Source: https://vercel.com/docs/caching/cdn-cache (last_updated 2026-09-14)
 * - `max-age` in Cache-Control alone does NOT cache Function responses on
 *   Vercel's CDN; an s-maxage (or CDN-specific header) is required.
 * - We use `Vercel-CDN-Cache-Control` rather than `CDN-Cache-Control`: it
 *   controls only Vercel's cache and is not forwarded to browsers or other
 *   CDNs, so the browser keeps seeing exactly PHOTO_CACHE_CONTROL. Within it
 *   `max-age` is the CDN TTL (docs example: 'Vercel-CDN-Cache-Control':
 *   'max-age=3600'). One year is Vercel's maximum cache time.
 * - Vercel's cache key already includes Accept, so webp/jpeg variants of a
 *   resized URL are cached separately (we still send `Vary: Accept`).
 * Only attach to 200 responses; error responses must not be long-cached.
 */
export const PHOTO_CDN_CACHE_HEADER = 'Vercel-CDN-Cache-Control'
export const PHOTO_CDN_CACHE_CONTROL = 'max-age=31536000'

/** Cache headers shared by every successful (200) photo response. */
export function photoCacheHeaders(): Record<string, string> {
  return {
    'Cache-Control': PHOTO_CACHE_CONTROL,
    [PHOTO_CDN_CACHE_HEADER]: PHOTO_CDN_CACHE_CONTROL,
  }
}

/**
 * Parse the `w` query value. null (absent) -> null; anything that is not an
 * exact decimal string naming one of PHOTO_WIDTHS -> 'invalid'.
 */
export function parsePhotoWidth(raw: string | null): PhotoWidth | null | 'invalid' {
  if (raw === null) return null
  if (!/^\d+$/.test(raw)) return 'invalid'
  // Exact string match also rejects leading zeros ("0400") so each width has
  // exactly one URL / CDN cache key.
  const w = PHOTO_WIDTHS.find((n) => String(n) === raw)
  return w ?? 'invalid'
}

/** webp when the client explicitly lists image/webp (with q > 0), otherwise jpeg. */
export function pickPhotoFormat(accept: string | null): PhotoFormat {
  if (!accept) return 'jpeg'
  for (const part of accept.split(',')) {
    const [type, ...params] = part.split(';').map((s) => s.trim().toLowerCase())
    if (type !== 'image/webp') continue
    const q = params.find((p) => p.startsWith('q='))
    if (q === undefined || Number(q.slice(2)) > 0) return 'webp'
  }
  return 'jpeg'
}

export function photoContentType(format: PhotoFormat): string {
  return format === 'webp' ? 'image/webp' : 'image/jpeg'
}

/** Response headers for a resized photo. */
export function resizedPhotoHeaders(format: PhotoFormat): Record<string, string> {
  return {
    'Content-Type': photoContentType(format),
    ...photoCacheHeaders(),
    Vary: 'Accept',
  }
}

/** Auto-orient (EXIF), shrink to at most `width` px wide, never enlarge. */
export async function resizePhoto(
  input: Buffer | Uint8Array,
  width: PhotoWidth,
  format: PhotoFormat,
): Promise<Buffer> {
  const pipeline = sharp(input)
    .rotate()
    .resize({ width, withoutEnlargement: true, fit: 'inside' })
  return (
    format === 'webp'
      ? pipeline.webp({ quality: 75 })
      : pipeline.jpeg({ quality: 78, mozjpeg: true })
  ).toBuffer()
}
