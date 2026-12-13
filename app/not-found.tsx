import type { Metadata } from 'next'
import Link from 'next/link'

// Root not-found supports a metadata export (Next 16 docs:
// node_modules/next/dist/docs/app/api-reference/file-conventions/not-found.md, "Metadata").
export const metadata: Metadata = {
  title: 'Not found',
}

export default function NotFound() {
  return (
    <main className="not-found">
      <h1>Page not found</h1>
      <p className="muted">
        The page you were looking for doesn&rsquo;t exist or has moved.
      </p>
      <p>
        <Link href="/vehicles" className="button-link">
          Browse inventory
        </Link>
      </p>
    </main>
  )
}
