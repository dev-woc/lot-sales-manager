'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export function isInventoryPath(pathname: string | null): boolean {
  return pathname === '/vehicles' || (pathname ?? '').startsWith('/vehicles/')
}

export default function SiteHeader() {
  const pathname = usePathname()
  const homeActive = pathname === '/'
  const inventoryActive = isInventoryPath(pathname)

  return (
    <>
      <a href="#content" className="skip-link">
        Skip to content
      </a>
      <header className="site-header">
        <nav aria-label="Main">
          <Link
            href="/"
            className="site-name"
            aria-current={homeActive ? 'page' : undefined}
          >
            Lot Sales Manager
          </Link>
          <Link href="/vehicles" aria-current={inventoryActive ? 'page' : undefined}>
            Inventory
          </Link>
        </nav>
      </header>
    </>
  )
}
