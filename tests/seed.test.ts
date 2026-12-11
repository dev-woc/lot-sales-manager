import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { buildVehicleRecords } from '../scripts/lib/manifest.mjs'
import { seed } from '../scripts/seed-vehicles.mjs'

type Row = Record<string, unknown>

/** In-memory fake honouring the ON CONFLICT keys; unlisted columns persist. */
function fakeClient() {
  const vehicles = new Map<string, Row>()
  const photos = new Map<string, Row>()
  let nextId = 1
  return {
    vehicles,
    photos,
    async query(text: string, params: unknown[] = []) {
      if (/INSERT INTO vehicles/.test(text)) {
        const [slug, folder, year, make, model, trim] = params
        const existing = vehicles.get(folder as string)
        if (existing) Object.assign(existing, { slug, year, make, model, trim })
        else
          vehicles.set(folder as string, {
            id: nextId++,
            slug,
            folder_name: folder,
            year,
            make,
            model,
            trim,
            vin: null,
            mileage: null,
            price_cents: null,
          })
        return [{ id: vehicles.get(folder as string)!.id }]
      }
      if (/INSERT INTO vehicle_photos/.test(text)) {
        const [vehicleId, filename, bytes, position] = params
        const key = `${vehicleId}/${filename}`
        const existing = photos.get(key)
        if (existing) Object.assign(existing, { bytes, position })
        else photos.set(key, { vehicle_id: vehicleId, filename, bytes, position })
        return []
      }
      throw new Error(`unexpected query: ${text}`)
    },
  }
}

const tsv = readFileSync(resolve(process.cwd(), 'data-2026-12-08/manifest.tsv'), 'utf8')

describe('seed', () => {
  it('is idempotent and never overwrites manually entered data', async () => {
    const db = fakeClient()
    const records = buildVehicleRecords(tsv)

    await seed(db, records)
    expect(db.vehicles.size).toBe(9)
    expect(db.photos.size).toBe(68)

    db.vehicles.get('2013-honda-pilot-ex-l')!.vin = 'ENTERED-LATER'
    await seed(db, records)

    expect(db.vehicles.size).toBe(9)
    expect(db.photos.size).toBe(68)
    expect(db.vehicles.get('2013-honda-pilot-ex-l')!.vin).toBe('ENTERED-LATER')
  })
})
