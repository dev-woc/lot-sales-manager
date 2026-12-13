import Link from 'next/link'
import {
  PLACEHOLDER_INTAKE_DATE,
  vehicleAging,
  type AgingBucket,
} from '../lib/aging'
import { NOT_ENTERED } from '../lib/display'
import { getAllVehicles } from '../lib/vehicles'
import './home.css'

// Aging depends on "now"; compute per request, not at build time.
export const dynamic = 'force-dynamic'

const BUCKETS: readonly AgingBucket[] = ['0-30', '31-45', '46-60', '60+']

export default function Home() {
  const vehicles = getAllVehicles()
  const asOf = new Date()
  const total = vehicles.length

  const bucketCounts: Record<AgingBucket, number> = {
    '0-30': 0,
    '31-45': 0,
    '46-60': 0,
    '60+': 0,
  }
  for (const v of vehicles) bucketCounts[vehicleAging(v, asOf).bucket]++
  const priced = vehicles.filter((v) => v.price_cents !== null).length

  return (
    <main className="home">
      <h1>Lot Sales Manager</h1>
      <p className="muted">
        Inventory aging and pricing status for the lot at a glance.
      </p>

      <h2>Inventory summary</h2>
      {total === 0 ? (
        <div className="home-empty" data-state="empty">
          <p>No vehicles in inventory yet.</p>
          <dl className="home-summary">
            <div className="dl-row">
              <dt>Units on lot</dt>
              <dd data-stat="units">{NOT_ENTERED}</dd>
            </div>
          </dl>
        </div>
      ) : (
        <>
          <dl className="home-summary">
            <div className="dl-row">
              <dt>Units on lot</dt>
              <dd data-stat="units">{total}</dd>
            </div>
            {BUCKETS.map((b) => (
              <div className="dl-row" key={b}>
                <dt>
                  <Link href="/vehicles">{b} days on lot</Link>
                </dt>
                <dd data-stat={`bucket-${b}`}>{bucketCounts[b]}</dd>
              </div>
            ))}
            <div className="dl-row">
              <dt>Units with price entered</dt>
              <dd data-stat="priced">
                {priced} of {total}
              </dd>
            </div>
          </dl>
          <p className="muted">
            Days on lot are counted from a shared placeholder intake date (
            {PLACEHOLDER_INTAKE_DATE}) until real per-unit intake dates are
            entered.
          </p>
        </>
      )}

      <p className="home-cta">
        <Link href="/vehicles">
          {total === 0 ? 'View inventory' : `View all ${total} vehicles`}
        </Link>
      </p>
    </main>
  )
}
