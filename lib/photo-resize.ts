// On-the-fly photo downsizing for the photo route (WAY-158).
// sharp resize options: https://sharp.pixelplumbing.com/api-resize
import sharp from 'sharp'

/** The only widths the photo route will produce (bounded cache keys / CPU). */
export const PHOTO_WIDTHS = [200, 400, 800, 1600] as const
export type PhotoWidth = (typeof PHOTO_WIDTHS)[number]

export type PhotoFormat = 'webp' | 'jpeg'

export const PHOTO_CACHE_CONTROL = 'public, max-age=31536000, immutable'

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
    'Cache-Control': PHOTO_CACHE_CONTROL,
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
