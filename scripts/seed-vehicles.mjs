#!/usr/bin/env node
/**
 * seed-vehicles.mjs -- loads data-2026-12-08/manifest.tsv into the DB.
 *
 * SAFETY: DRY-RUN BY DEFAULT. With no arguments it prints a summary and opens
 * no connection. `--apply` requires DATABASE_URL in the environment.
 * Never run by CI, build or test.
 *
 * Re-seeding only refreshes identity columns (slug, year, make, model, trim)
 * and photo bytes/position. VIN, mileage, prices, costs, notes, intake_date
 * and status are never overwritten.
 */

import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { buildVehicleRecords } from './lib/manifest.mjs'

const VEHICLE_UPSERT = `INSERT INTO vehicles (slug, folder_name, year, make, model, trim)
VALUES ($1, $2, $3, $4, $5, $6)
ON CONFLICT (folder_name) DO UPDATE SET
  slug = EXCLUDED.slug,
  year = EXCLUDED.year,
  make = EXCLUDED.make,
  model = EXCLUDED.model,
  trim = EXCLUDED.trim
RETURNING id`

const PHOTO_UPSERT = `INSERT INTO vehicle_photos (vehicle_id, filename, bytes, position)
VALUES ($1, $2, $3, $4)
ON CONFLICT (vehicle_id, filename) DO UPDATE SET
  bytes = EXCLUDED.bytes,
  position = EXCLUDED.position`

/** @param sqlClient object with `query(text, params)` returning rows */
export async function seed(sqlClient, records) {
  let photos = 0
  for (const v of records) {
    const rows = await sqlClient.query(VEHICLE_UPSERT, [v.folderName, v.folderName, v.year, v.make, v.model, v.trim])
    const id = rows[0].id
    for (const p of v.photos) {
      await sqlClient.query(PHOTO_UPSERT, [id, p.filename, p.bytes, p.position])
      photos += 1
    }
  }
  return { vehicles: records.length, photos }
}

async function main() {
  const apply = process.argv.includes('--apply')
  const manifestPath = resolve(process.cwd(), 'data-2026-12-08', 'manifest.tsv')
  const records = buildVehicleRecords(await readFile(manifestPath, 'utf8'))
  const photoCount = records.reduce((n, v) => n + v.photos.length, 0)

  if (!apply) {
    console.log('DRY RUN -- no database connection will be opened.')
    console.log(`Would seed ${records.length} vehicles and ${photoCount} photos:`)
    for (const v of records) {
      console.log(`  ${v.folderName}: ${v.year} ${v.make} ${v.model} ${v.trim ?? '(no trim)'} -- ${v.photos.length} photos`)
    }
    console.log('Nothing was executed. Re-run with --apply to connect and execute.')
    return
  }

  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    console.error('Refusing to --apply: DATABASE_URL is not set in the environment.')
    process.exit(1)
  }

  const { neon } = await import('@neondatabase/serverless')
  const result = await seed(neon(connectionString), records)
  console.log(`Seeded ${result.vehicles} vehicles and ${result.photos} photos.`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main()
}
