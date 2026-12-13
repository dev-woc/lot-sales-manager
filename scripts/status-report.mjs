#!/usr/bin/env node
/**
 * status-report.mjs -- standalone CLI status report generator.
 *
 * Prints the current status report to stdout. Uses tsx to resolve
 * TypeScript imports from the lib/ directory.
 *
 * Usage:
 *   npx tsx scripts/status-report.mjs
 *
 * Dry-run safe: never reads process.env.DATABASE_URL, never opens
 * a database connection, never writes anything.
 */

import { getAllVehicles } from '../lib/vehicles.ts'
import { buildStatusReport, generateStatusReport } from '../lib/status-report.ts'

const vehicles = getAllVehicles()
const asOf = new Date()

// Print the structured data summary first (JSON on stderr), then the
// human-readable report on stdout.
const data = buildStatusReport({ vehicles, asOf })
console.error(JSON.stringify(data, null, 2))

console.log(generateStatusReport({ vehicles, asOf }))
