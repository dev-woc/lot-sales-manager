import { readFile } from 'node:fs/promises'
import { getPhotoPath } from '../../../../../lib/vehicles'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ folder: string; filename: string }> },
): Promise<Response> {
  const { folder, filename } = await params
  const path = getPhotoPath(folder, filename)
  if (!path) return new Response('Not found', { status: 404 })
  let file: Buffer
  try {
    file = await readFile(path)
  } catch {
    return new Response('Not found', { status: 404 })
  }
  return new Response(new Uint8Array(file), {
    headers: {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  })
}
