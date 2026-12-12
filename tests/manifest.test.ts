import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { buildVehicleRecords, parseFolderName, parseManifest } from '../scripts/lib/manifest.mjs'

const dataDir = resolve(process.cwd(), 'data-2026-12-08')
const tsv = readFileSync(join(dataDir, 'manifest.tsv'), 'utf8')

const expected: Array<[string, number, string, string, string | null]> = [
  ['2005-hyundai-santa-fe', 2005, 'Hyundai', 'Santa Fe', null],
  ['2009-toyota-highlander-base', 2009, 'Toyota', 'Highlander', 'Base'],
  ['2011-cadillac-srx-luxury', 2011, 'Cadillac', 'SRX', 'Luxury'],
  ['2013-honda-pilot-ex-l', 2013, 'Honda', 'Pilot', 'EX-L'],
  ['2018-passport-travel-trailer', 2018, 'Passport', 'Travel Trailer', null],
  ['2008-mercedes-benz-clk350-coupe', 2008, 'Mercedes-Benz', 'CLK350', 'Coupe'],
  ['2017-lincoln-mkc-select', 2017, 'Lincoln', 'MKC', 'Select'],
  ['2013-mercedes-benz-e350-coupe', 2013, 'Mercedes-Benz', 'E350', 'Coupe'],
  ['2019-dodge-grand-caravan-sxt', 2019, 'Dodge', 'Grand Caravan', 'SXT'],
]

describe('parseFolderName', () => {
  it.each(expected)('%s', (folder, year, make, model, trim) => {
    expect(parseFolderName(folder)).toEqual({ folderName: folder, year, make, model, trim })
  })
})

describe('real manifest', () => {
  const vehicles = parseManifest(tsv)

  it('yields 9 vehicles and 68 photos', () => {
    expect(vehicles).toHaveLength(9)
    expect(vehicles.reduce((n, v) => n + v.photos.length, 0)).toBe(68)
  })

  it('has per-vehicle photo counts in manifest order', () => {
    expect(vehicles.map((v) => v.photos.length)).toEqual([8, 7, 8, 10, 8, 4, 6, 9, 8])
  })

  it('uses 1-based positions in manifest order', () => {
    for (const v of vehicles) {
      expect(v.photos.map((p) => p.position)).toEqual(v.photos.map((_, i) => i + 1))
    }
  })

  it('matches the files on disk', () => {
    let jpgs = 0
    for (const folder of readdirSync(dataDir, { withFileTypes: true })) {
      if (folder.isDirectory()) {
        jpgs += readdirSync(join(dataDir, folder.name)).filter((f) => f.endsWith('.jpg')).length
      }
    }
    expect(jpgs).toBe(68)
    for (const v of vehicles) {
      expect(existsSync(join(dataDir, v.folderName)), v.folderName).toBe(true)
      for (const p of v.photos) {
        expect(existsSync(join(dataDir, v.folderName, p.filename)), p.filename).toBe(true)
      }
    }
  })

  it('leaves all nullable fields null, never 0', () => {
    for (const r of buildVehicleRecords(tsv)) {
      for (const k of [
        'vin',
        'mileage',
        'price_cents',
        'condition_notes',
        'purchase_price_cents',
        'auction_fee_cents',
        'transport_cost_cents',
        'recon_cost_cents',
        'holding_cost_cents',
      ] as const) {
        expect(r[k], k).toBeNull()
      }
    }
  })
})

describe('parseManifest errors', () => {
  it('throws on wrong field count', () => {
    expect(() => parseManifest('a-b\t01.jpg')).toThrow()
    expect(() => parseManifest('2005-x-y\t01.jpg\t10\textra')).toThrow()
  })
  it('throws on non-integer bytes', () => {
    expect(() => parseManifest('2005-x-y\t01.jpg\t1.5')).toThrow()
    expect(() => parseManifest('2005-x-y\t01.jpg\tabc')).toThrow()
  })
  it('throws on bad filenames', () => {
    expect(() => parseManifest('2005-x-y\t../01.jpg\t10')).toThrow()
    expect(() => parseManifest('2005-x-y\t01.png\t10')).toThrow()
  })
  it('tolerates CRLF and a trailing blank line', () => {
    expect(parseManifest('2005-x-y\t01.jpg\t10\r\n2005-x-y\t02.jpg\t11\r\n')[0].photos).toHaveLength(2)
  })
})
