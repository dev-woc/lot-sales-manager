import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getAllVehicles, getVehicle, vehicleTitle } from '../../../lib/vehicles'
import {
  displayDollars,
  displayFrontGross,
  displayMileage,
  displayValue,
  pluralize,
} from '../../../lib/display'
import { allInCostCents, frontGrossCents } from '../../../lib/margin'
import { vehicleAging } from '../../../lib/aging'
import PhotoGallery from './PhotoGallery'
import AgingBadge from '../AgingBadge'

// Allowed `?w=` widths of the photo route (mirrors PHOTO_WIDTHS in
// lib/photo-resize.ts, which is server-only/sharp and must not be imported here).
type PhotoWidth = 200 | 300 | 400 | 800 | 1600
const TILE_WIDTHS: PhotoWidth[] = [200, 300, 400, 800]
const HERO_WIDTHS: PhotoWidth[] = [400, 800]
const LIGHTBOX_WIDTH: PhotoWidth = 1600

/**
 * Hero rendered width. Must track `.vehicle-hero` / `main.vehicle-detail`
 * in app/globals.css:
 * - <=767px: single column, main padding 1rem -> 100vw - 2rem
 * - >=768px: `minmax(0,3fr) minmax(16rem,2fr)` with 1rem gap inside
 *   min(100vw - 3rem, 72rem); the 2fr track always exceeds 16rem here, so
 *   hero = 3/5 * (100vw - 3rem - 1rem) = 60vw - 2.4rem
 * - >=1200px: main hits 72rem (1152px) -> 3/5 * (1152 - 16) = 682px
 */
const HERO_SIZES =
  '(max-width: 767px) calc(100vw - 2rem), ' +
  '(max-width: 1199px) calc(60vw - 2.4rem), ' +
  '682px'

// Days on lot depends on "now", so this page must render per request.
export const dynamic = 'force-dynamic'

type Params = { folder: string }

export function generateStaticParams(): Params[] {
  return getAllVehicles().map((v) => ({ folder: v.folderName }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>
}): Promise<Metadata> {
  const { folder } = await params
  const v = getVehicle(folder)
  if (!v) return {}
  return { title: vehicleTitle(v) }
}

export default async function VehiclePage({
  params,
}: {
  params: Promise<Params>
}) {
  const { folder } = await params
  const v = getVehicle(folder)
  if (!v) notFound()

  const title = vehicleTitle(v)
  const photos = [...v.photos].sort((a, b) => a.position - b.position)
  const n = photos.length
  const first = photos[0]
  const photoSrc = (filename: string, w: PhotoWidth) =>
    `/vehicles/${folder}/photos/${filename}?w=${w}`
  const srcSet = (filename: string, widths: PhotoWidth[]) =>
    widths.map((w) => `${photoSrc(filename, w)} ${w}w`).join(', ')
  const { days, bucket } = vehicleAging(v, new Date())

  const facts: Array<[string, string, ReactNode]> = [
    ['Price', 'price', displayDollars(v.price_cents)],
    ['Mileage', 'mileage', displayMileage(v.mileage)],
    ['VIN', 'vin', displayValue(v.vin)],
    [
      'On lot',
      'on_lot',
      <>
        <span data-fact="days">{pluralize(days, 'day')}</span> (
        <AgingBadge bucket={bucket} data-fact="bucket" />)
      </>,
    ],
  ]

  const fg = frontGrossCents(v)
  const isLoss = fg !== null && fg < 0

  const fields: Array<[string, string, string]> = [
    ['VIN', 'vin', displayValue(v.vin)],
    ['Mileage', 'mileage', displayMileage(v.mileage)],
    ['Condition notes', 'condition_notes', displayValue(v.condition_notes)],
    ['Price', 'price', displayDollars(v.price_cents)],
    ['Purchase price', 'purchase_price', displayDollars(v.purchase_price_cents)],
    ['Auction fee', 'auction_fee', displayDollars(v.auction_fee_cents)],
    ['Transport cost', 'transport_cost', displayDollars(v.transport_cost_cents)],
    ['Recon cost', 'recon_cost', displayDollars(v.recon_cost_cents)],
    ['Holding cost', 'holding_cost', displayDollars(v.holding_cost_cents)],
  ]

  return (
    <main className="vehicle-detail">
      <nav aria-label="Breadcrumb" className="breadcrumb">
        <Link href="/vehicles">← Inventory</Link>
      </nav>
      <h1>{title}</h1>
      <div className="vehicle-hero">
        {first && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className="hero-img"
            src={photoSrc(first.filename, 800)}
            srcSet={srcSet(first.filename, HERO_WIDTHS)}
            sizes={HERO_SIZES}
            width={800}
            height={600}
            fetchPriority="high"
            decoding="async"
            alt={`${title} photo 1 of ${n}`}
          />
        )}
        <aside aria-label="Key facts" className="facts">
          <dl>
            {facts.map(([label, key, value]) => (
              <div key={key} className="dl-row">
                <dt>{label}</dt>
                <dd data-fact={key}>{value}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>
      <PhotoGallery
        title={title}
        photos={photos.map((p) => ({
          src: photoSrc(p.filename, 300),
          srcSet: srcSet(p.filename, TILE_WIDTHS),
          fullSrc: photoSrc(p.filename, LIGHTBOX_WIDTH),
          alt: `${title} photo ${p.position} of ${n}`,
        }))}
      />
      <h2>Details</h2>
      <dl>
        {fields.map(([label, key, value]) => (
          <div key={key} className="dl-row">
            <dt>{label}</dt>
            <dd data-field={key}>{value}</dd>
          </div>
        ))}
      </dl>
      <dl aria-label="Margin">
        <div className="dl-row"><dt>All-in cost</dt><dd data-calc="all_in_cost">{displayDollars(allInCostCents(v))}</dd></div>
        <div className="dl-row">
          <dt>Front gross</dt>
          <dd
            data-calc="front_gross"
            className={isLoss ? 'loss' : undefined}
            data-loss={isLoss ? 'true' : undefined}
          >
            {displayFrontGross(fg)}
          </dd>
        </div>
      </dl>
      <p className="muted">
        All-in cost = purchase price + auction fee + transport cost + recon
        cost + holding cost. Front gross = price minus all-in cost. Shown only
        when every input is entered.
      </p>
    </main>
  )
}
