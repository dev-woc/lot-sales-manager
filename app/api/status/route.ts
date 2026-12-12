import { getAllVehicles } from '../../../lib/vehicles'
import { deployStatusFromEnv, generateStatusReport } from '../../../lib/status-report'

export const dynamic = 'force-dynamic'

export function GET() {
  return new Response(
    generateStatusReport({
      vehicles: getAllVehicles(),
      asOf: new Date(),
      deploy: deployStatusFromEnv(process.env),
    }),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  )
}
