import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import './globals.css'

export const metadata: Metadata = {
  title: 'lot-sales-manager',
  description:
    'Day-to-day operations assistant for a small used-car lot: inventory aging, margin tracking, and listing generation.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
