import { open, readFile, type FileHandle } from 'node:fs/promises'
import { Readable } from 'node:stream'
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
 * Without `w`: the original JPEG bytes, streamed. With `w`: a downsized webp (if the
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

  if (width === null) return streamOriginal(path)

  // Resized outputs are small, so buffering the source here is fine.
  let file: Buffer
  try {
    file = await readFile(path)
  } catch {
    return new Response('Not found', { status: 404 })
  }

  const format = pickPhotoFormat(req.headers.get('accept'))
  const resized = await resizePhoto(file, width, format)
  return new Response(new Uint8Array(resized), {
    headers: resizedPhotoHeaders(format),
  })
}

/**
 * Stream the original JPEG instead of buffering it. Vercel Function responses
 * are capped at 4.5 MB unless streamed (bigger buffered bodies fail with 500
 * FUNCTION_RESPONSE_PAYLOAD_TOO_LARGE), and originals go up to ~5.1 MB.
 * Source: https://vercel.com/docs/functions/limitations ("Response body size",
 * last_updated 2026-08-24).
 * The file is opened and stat'ed up front so a missing/unreadable file is a
 * clean 404 (no cache headers) rather than a stream error after a 200.
 */
async function streamOriginal(path: string): Promise<Response> {
  let handle: FileHandle
  let size: number
  try {
    handle = await open(path, 'r')
  } catch {
    return new Response('Not found', { status: 404 })
  }
  try {
    const st = await handle.stat()
    if (!st.isFile()) throw new Error('not a file')
    size = st.size
  } catch {
    await handle.close().catch(() => {})
    return new Response('Not found', { status: 404 })
  }

  // autoClose (default) closes the handle on end/error/destroy (client abort).
  const body = Readable.toWeb(handle.createReadStream()) as ReadableStream<Uint8Array>
  return new Response(body, {
    headers: {
      'Content-Type': 'image/jpeg',
      'Content-Length': String(size),
      ...photoCacheHeaders(),
    },
  })
}
