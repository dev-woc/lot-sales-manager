import { readFile } from 'node:fs/promises'
import { getPhotoPath } from '../../../../../lib/vehicles'
import {
  parsePhotoWidth,
  photoCacheHeaders,
  pickPhotoFormat,
  resizePhoto,
  resizedPhotoHeaders,
} from '../../../../../lib/photo-resize'

// sharp is a native module; it needs the Node.js runtime.
export const runtime = 'nodejs'

/**
 * GET /vehicles/{folder}/photos/{filename}[?w=200|300|400|800|1600]
 * Without `w`: the original JPEG bytes. With `w`: a downsized webp (if the
 * Accept header lists image/webp) or jpeg, never wider than `w`.
 * 200s carry long browser + Vercel CDN cache headers (see photoCacheHeaders);
 * 400/404 responses deliberately carry none.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ folder: string; filename: string }> },
): Promise<Response> {
  const search = new URL(req.url).searchParams
  if (search.getAll('w').length > 1) {
    return new Response('Bad request', { status: 400 })
  }

  const { folder, filename } = await params
  const path = getPhotoPath(folder, filename)
  if (!path) return new Response('Not found', { status: 404 })

  const width = parsePhotoWidth(search.get('w'))
  if (width === 'invalid') return new Response('Bad request', { status: 400 })

  let file: Buffer
  try {
    file = await readFile(path)
  } catch {
    return new Response('Not found', { status: 404 })
  }

  if (width === null) {
    return new Response(new Uint8Array(file), {
      headers: {
        'Content-Type': 'image/jpeg',
        ...photoCacheHeaders(),
      },
    })
  }

  const format = pickPhotoFormat(req.headers.get('accept'))
  const resized = await resizePhoto(file, width, format)
  return new Response(new Uint8Array(resized), {
    headers: resizedPhotoHeaders(format),
  })
}
