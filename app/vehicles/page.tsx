import type { Metadata } from 'next'
import { getAllVehicles } from '../../lib/vehicles'
import VehicleIndex from './VehicleIndex'

// Aging depends on "now"; compute per request, not at build time.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Inventory' }

export default function VehiclesIndexPage() {
  return <VehicleIndex vehicles={getAllVehicles()} asOf={new Date()} />
}
