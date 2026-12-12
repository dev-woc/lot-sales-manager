import Link from 'next/link'

// No metadata export: Next 16 documents metadata only for the root
// app/not-found.js and app/global-not-found.js, not nested not-found files.
export default function VehicleNotFound() {
  return (
    <main className="not-found">
      <h1>Vehicle not found</h1>
      <p className="muted">
        That vehicle isn&rsquo;t in inventory. It may have been sold, or the
        link may be wrong.
      </p>
      <p>
        <Link href="/vehicles" className="button-link">
          Back to inventory
        </Link>
      </p>
    </main>
  )
}
