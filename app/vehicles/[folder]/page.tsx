import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getAllVehicles, getVehicle, vehicleTitle } from '../../../lib/vehicles'
import { displayCents, displayValue } from '../../../lib/display'
import { allInCostCents, frontGrossCents } from '../../../lib/margin'

type Params = { folder: string }

// Rendered tile width of `.gallery` (auto-fill minmax(12rem,1fr), gap .5rem,
// inside `main` max-width 48rem with 1.5rem side padding):
//   < 440px viewport: 1 column  = 100vw - 3rem
//   440-639px:        2 columns <= ~292px (50vw is a safe upper bound)
//   >= 640px:         3 columns <= ~236px (main caps at 48rem)
// Keeping this accurate keeps naturalWidth <= 2x clientWidth (WAY-158).
const GALLERY_SIZES =
  '(max-width: 439px) calc(100vw - 3rem), (max-width: 639px) 50vw, 240px'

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

  const fields: Array<[string, string, string]> = [
    ['VIN', 'vin', displayValue(v.vin)],
    ['Mileage', 'mileage', displayValue(v.mileage)],
    ['Condition notes', 'condition_notes', displayValue(v.condition_notes)],
    ['Price', 'price', displayCents(v.price_cents)],
    ['Purchase price', 'purchase_price', displayCents(v.purchase_price_cents)],
    ['Auction fee', 'auction_fee', displayCents(v.auction_fee_cents)],
    ['Transport cost', 'transport_cost', displayCents(v.transport_cost_cents)],
    ['Recon cost', 'recon_cost', displayCents(v.recon_cost_cents)],
    ['Holding cost', 'holding_cost', displayCents(v.holding_cost_cents)],
  ]

  return (
    <main>
      <h1>{title}</h1>
      <section aria-label="Photo gallery">
        <p className="muted">{`${n} photos`}</p>
        <div className="gallery">
          {photos.map((p, i) => {
            const url = `/vehicles/${folder}/photos/${p.filename}`
            return (
              <a
                key={p.filename}
                href={`${url}?w=1600`}
                aria-label={`View full size photo ${p.position} of ${n}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`${url}?w=400`}
                  srcSet={`${url}?w=400 400w, ${url}?w=800 800w`}
                  sizes={GALLERY_SIZES}
                  width={300}
                  height={400}
                  alt={`${title} photo ${p.position} of ${n}`}
                  decoding="async"
                  {...(i === 0
                    ? { fetchPriority: 'high' as const }
                    : { loading: 'lazy' as const })}
                />
              </a>
            )
          })}
        </div>
      </section>
      <dl>
        {fields.map(([label, key, value]) => (
          <div key={key} style={{ display: 'contents' }}>
            <dt>{label}</dt>
            <dd data-field={key}>{value}</dd>
          </div>
        ))}
      </dl>
      <dl aria-label="Margin">
        <div style={{ display: 'contents' }}><dt>All-in cost</dt><dd data-calc="all_in_cost">{displayCents(allInCostCents(v))}</dd></div>
        <div style={{ display: 'contents' }}><dt>Front gross</dt><dd data-calc="front_gross">{displayCents(frontGrossCents(v))}</dd></div>
      </dl>
      <p className="muted">
        All-in cost = purchase price + auction fee + transport cost + recon
        cost + holding cost. Front gross = price minus all-in cost. Shown only
        when every input is entered.
      </p>
    </main>
  )
}
