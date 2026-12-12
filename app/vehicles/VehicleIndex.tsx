import type { VehicleRecord } from '../../lib/vehicles'
import { vehicleTitle } from '../../lib/vehicles'
import { vehicleAging } from '../../lib/aging'
import { pluralize } from '../../lib/display'
import AgingBadge from './AgingBadge'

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
        {vehicles.map((v) => {
          const title = vehicleTitle(v)
          const { days, bucket } = vehicleAging(v, asOf)
          const first = [...v.photos].sort((a, b) => a.position - b.position)[0]
          return (
            <li key={v.folderName} data-folder={v.folderName}>
              {first && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/vehicles/${v.folderName}/photos/${first.filename}`}
                  alt={`${title} thumbnail`}
                  loading="lazy"
                />
              )}
              <a href={`/vehicles/${v.folderName}`}>{title}</a>{' · '}
              <span data-field="days">{`On lot ${pluralize(days, 'day')}`}</span>{' · '}
              <AgingBadge bucket={bucket} data-field="bucket" />
            </li>
          )
        })}
      </ul>
    </main>
  )
}
