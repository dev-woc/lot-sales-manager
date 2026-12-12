import type { NextConfig } from 'next'

// Data files ship with the Vercel Functions that read them (WAY-158).
// Next.js traces `fs` usage with @vercel/nft. Keys are route globs (picomatch,
// brackets escaped), values are globs from the project root.
// Source: https://nextjs.org/docs/app/api-reference/config/next-config-js/output
// (lastUpdated 2026-12-01). Function size limit is 250 MB uncompressed:
// https://vercel.com/docs/functions/limitations
const DATA = './data-2026-12-08'
const PHOTO_ROUTE = '/vehicles/\\[folder\\]/photos/\\[filename\\]'
// Routes that read only the manifest (via lib/vehicles.ts), never the photos.
const MANIFEST_ONLY_ROUTES = ['/vehicles', '/vehicles/\\[folder\\]', '/api/status']

const nextConfig: NextConfig = {
  // Explicit guarantee. nft already finds these via lib/vehicles.ts's
  // join(process.cwd(), 'data-2026-12-08'), but that is a heuristic.
  outputFileTracingIncludes: {
    [PHOTO_ROUTE]: [`${DATA}/**/*`],
    '/vehicles': [`${DATA}/manifest.tsv`],
    '/vehicles/\\[folder\\]': [`${DATA}/manifest.tsv`],
  },
  // That same heuristic pulls the WHOLE data dir (every photo) into every
  // route that imports lib/vehicles.ts. Only the photo route serves photos.
  outputFileTracingExcludes: Object.fromEntries(
    MANIFEST_ONLY_ROUTES.map((route) => [route, [`${DATA}/**/*.jpg`]]),
  ),
}

export default nextConfig
