import Link from 'next/link'
import { displayValue } from '../lib/display'

export default function Home() {
  return (
    <main>
      <h1>Lot Sales Manager</h1>
      <p className="muted">
        Operations dashboard for a small used-car lot: inventory aging, margin
        and acquisition decisions, and listing generation.
      </p>

      <h2>Inventory data not yet loaded</h2>
      <p>
        No vehicle records have been loaded into this app yet. The values below
        are placeholders &mdash; not zeros, and not real inventory figures. They
        will populate once the inventory data source is connected.
      </p>

      <dl>
        <dt>Vehicles</dt>
        <dd>{displayValue(null)}</dd>
      </dl>

      <p>
        <Link href="/vehicles">View inventory</Link>
      </p>

      <p className="muted">
        Scope and requirements are defined in <code>docs/PRD.md</code>, the
        source of truth for this project.
      </p>
    </main>
  )
}
