// Stand-in data source: reads the committed manifest through the same parser
// the seed script uses. Replace with real DB queries once Neon is provisioned
// and the DB wiring lands.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildVehicleRecords } from '../scripts/lib/manifest.mjs'
import type { VehicleRecord } from '../scripts/lib/manifest.mjs'

export type { VehicleRecord }

const DATA_DIR = join(process.cwd(), 'data-2026-12-08')

let cache: VehicleRecord[] | undefined

export function getAllVehicles(): VehicleRecord[] {
  if (!cache) {
    cache = buildVehicleRecords(
      readFileSync(join(DATA_DIR, 'manifest.tsv'), 'utf8'),
    )
  }
  return cache
}

export function getVehicle(folder: string): VehicleRecord | undefined {
  return getAllVehicles().find((v) => v.folderName === folder)
}

export function vehicleTitle(v: VehicleRecord): string {
  return [v.year, v.make, v.model, v.trim].filter((p) => p !== null).join(' ')
}

/** Absolute path only for a folder/filename pair present in the manifest. */
export function getPhotoPath(folder: string, filename: string): string | null {
  const v = getVehicle(folder)
  if (!v || !v.photos.some((p) => p.filename === filename)) return null
  return join(DATA_DIR, v.folderName, filename)
}
