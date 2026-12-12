import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import SiteHeader from './SiteHeader'
import './globals.css'

export const metadata: Metadata = {
  title: {
    default: 'Lot Sales Manager',
    template: '%s · Lot Sales Manager',
  },
  description:
    'Day-to-day operations assistant for a small used-car lot: inventory aging, margin tracking, and listing generation.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SiteHeader />
        <div id="content" tabIndex={-1}>
          {children}
        </div>
      </body>
    </html>
  )
}
