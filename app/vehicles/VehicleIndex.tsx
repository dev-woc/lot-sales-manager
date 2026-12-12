import type { VehicleRecord } from '../../lib/vehicles'
import { vehicleTitle } from '../../lib/vehicles'
import { vehicleAging } from '../../lib/aging'

// Thumbnails request resized derivatives via the photo route's `?w=` param
// (WAY-158) instead of the 3-5 MB originals.
const photoUrl = (folder: string, filename: string) =>
  `/vehicles/${folder}/photos/${filename}`

export default function VehicleIndex({
  vehicles,
  asOf,
}: {
  vehicles: VehicleRecord[]
  asOf: Date
}) {
  return (
    <main>
      <h1>Inventory</h1>
      <p className="muted">
        Days are counted from a shared placeholder intake date (2026-12-08)
        until real per-unit dates are entered.
      </p>
      <ul aria-label="Vehicles">
        {vehicles.map((v, i) => {
          const title = vehicleTitle(v)
          const { days, bucket } = vehicleAging(v, asOf)
          const first = [...v.photos].sort((a, b) => a.position - b.position)[0]
          return (
            <li key={v.folderName} data-folder={v.folderName}>
              {first && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  className="thumb"
                  src={`${photoUrl(v.folderName, first.filename)}?w=200`}
                  srcSet={`${photoUrl(v.folderName, first.filename)}?w=200 200w, ${photoUrl(v.folderName, first.filename)}?w=400 400w`}
                  sizes="160px"
                  width={160}
                  height={120}
                  alt={`${title} thumbnail`}
                  decoding="async"
                  {...(i === 0
                    ? { fetchPriority: 'high' as const }
                    : { loading: 'lazy' as const })}
                />
              )}
              <a href={`/vehicles/${v.folderName}`}>{title}</a>{' '}
              <span data-field="days">{`${days} days`}</span>{' '}
              <span data-field="bucket">{bucket}</span>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
