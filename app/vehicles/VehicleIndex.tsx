import type { VehicleRecord } from '../../lib/vehicles'
import { vehicleTitle } from '../../lib/vehicles'
import { formatDays, vehicleAging } from '../../lib/aging'

export default function VehicleIndex({
  vehicles,
  asOf,
}: {
  vehicles: VehicleRecord[]
  asOf: Date
}) {
  return (
    <main className="inventory">
      <h1>Inventory</h1>
      <p className="muted">
        Days are counted from a shared placeholder intake date (2026-12-08)
        until real per-unit dates are entered.
      </p>
      <ul className="vehicle-grid" aria-label="Vehicles">
        {vehicles.map((v) => {
          const title = vehicleTitle(v)
          const { days, bucket } = vehicleAging(v, asOf)
          const first = [...v.photos].sort((a, b) => a.position - b.position)[0]
          return (
            <li key={v.folderName} className="vehicle-card" data-folder={v.folderName}>
              <a className="vehicle-card-link" href={`/vehicles/${v.folderName}`}>
                {first ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    className="vehicle-thumb"
                    src={`/vehicles/${v.folderName}/photos/${first.filename}`}
                    alt={`${title} thumbnail`}
                    width={400}
                    height={300}
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <span className="vehicle-thumb vehicle-thumb--empty" aria-hidden="true" />
                )}
                <span className="vehicle-card-title" data-field="title">
                  {title}
                </span>
                <span className="vehicle-card-meta">
                  <span className="vehicle-card-days">
                    On lot: <span data-field="days">{formatDays(days)}</span>
                  </span>
                  <span
                    className="aging-badge"
                    data-bucket={bucket}
                    aria-label={`Aging bucket: ${bucket} days`}
                  >
                    <span data-field="bucket">{bucket}</span> days
                  </span>
                </span>
              </a>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
