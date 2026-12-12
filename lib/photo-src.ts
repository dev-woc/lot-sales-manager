// Pure URL helpers for the photo resize route (WAY-158).
// Must stay free of server-only imports (no sharp): used by components.
// Widths mirror PHOTO_WIDTHS in lib/photo-resize.ts; the route rejects any
// other `w` with 400.

export const THUMB_WIDTHS = [200, 300, 400, 800] as const

export type PhotoWidth = 200 | 300 | 400 | 800 | 1600

export function photoUrl(folder: string, filename: string, w?: PhotoWidth): string {
  const base = `/vehicles/${folder}/photos/${filename}`
  return w === undefined ? base : `${base}?w=${w}`
}

export function photoSrcSet(
  folder: string,
  filename: string,
  widths: readonly PhotoWidth[],
): string {
  return widths.map((w) => `${photoUrl(folder, filename, w)} ${w}w`).join(', ')
}

/**
 * `sizes` for .vehicle-thumb on /vehicles, derived from app/globals.css
 * (main: padding 2rem 1.5rem, main.inventory max-width 60rem content-box;
 * .vehicle-grid gap 1rem, minmax(16rem, 1fr); .vehicle-card-link padding
 * 0.75rem + 1px border, border-box). Content width C = min(100vw - 48px, 960px).
 *
 *   <= 640px (40rem): list layout, thumb is a fixed 7rem = 112px column.
 *   641-847px: 2 columns, thumb = (C - 16)/2 - 26 = 50vw - 58px   (~262-365px)
 *   848-1007px: 3 columns, thumb = (C - 32)/3 - 26 ~= 33.33vw - 53px (~230-283px)
 *   >= 1008px: C capped at 960 -> 3 columns, thumb = 283px.
 *
 * A 3rd column fits once C + 16 >= 3 * (256 + 16), i.e. C >= 800, vw >= 848.
 */
export const THUMB_SIZES = [
  '(max-width: 40rem) 112px',
  '(max-width: 847px) calc(50vw - 58px)',
  '(max-width: 1007px) calc(33.33vw - 53px)',
  '283px',
].join(', ')
