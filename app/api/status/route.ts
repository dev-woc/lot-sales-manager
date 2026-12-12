import { getAllVehicles } from '../../../lib/vehicles'
import { generateStatusReport } from '../../../lib/status-report'

export const dynamic = 'force-dynamic'

export function GET() {
  return new Response(
    generateStatusReport({ vehicles: getAllVehicles(), asOf: new Date() }),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  )
}
