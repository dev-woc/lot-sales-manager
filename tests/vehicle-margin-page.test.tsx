import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import VehiclePage from '../app/vehicles/[folder]/page'
import { getAllVehicles } from '../lib/vehicles'

async function renderPage(folder: string) {
  return render(await VehiclePage({ params: Promise.resolve({ folder }) }))
}

// Every cost input, plus the price it is measured against. All five cost
// inputs are required for all-in cost / front gross to compute; with the seed
// data none of them is entered, so every one of these must render the
// NOT_ENTERED placeholder -- never a number, and never `$0.00`.
const REQUIRED_INPUT_FIELDS = [
  'price',
  'purchase_price',
  'auction_fee',
  'transport_cost',
  'recon_cost',
  'holding_cost',
]

// Every `dd[data-field]` the vehicle page renders, in render order. Holding
// cost is the 5th required all-in cost input (WAY-130) and renders last, after
// recon cost.
const ALL_FIELD_KEYS = [
  'vin',
  'mileage',
  'condition_notes',
  'price',
  'purchase_price',
  'auction_fee',
  'transport_cost',
  'recon_cost',
  'holding_cost',
]

const CALC_FIELDS = ['all_in_cost', 'front_gross']

describe('vehicle page margin rows', () => {
  const vehicles = getAllVehicles()

  it('covers all 9 vehicles', () => {
    expect(vehicles).toHaveLength(9)
  })

  it.each(vehicles.map((v) => [v.folderName]))('%s shows not entered for calculated rows', async (folder) => {
    const { container } = await renderPage(folder)

    for (const key of CALC_FIELDS) {
      const dd = container.querySelector(`dd[data-calc="${key}"]`)
      expect(dd).not.toBeNull()
      expect(dd!.textContent).toBe('not entered')
      expect(dd!.textContent).not.toContain('$')
      expect(dd!.textContent).not.toMatch(/\d/)
    }

    const dds = [...container.querySelectorAll('dd[data-field]')]
    expect(dds).toHaveLength(9)
    // The page's field list must match exactly, and in order: a new or
    // reordered row has to be reflected here deliberately.
    expect(dds.map((dd) => dd.getAttribute('data-field'))).toEqual(ALL_FIELD_KEYS)

    // With every input missing, no amount is fabricated anywhere on the page:
    // no currency at all, and no leaked null/undefined.
    const text = container.textContent ?? ''
    expect(text).not.toContain('$')
    expect(text).not.toMatch(/\$\s?\d/)
    expect(text).not.toContain('null')
    expect(text).not.toContain('undefined')
  })

  it.each(vehicles.map((v) => [v.folderName]))('%s renders holding cost as "not entered", never a derived amount', async (folder) => {
    const { container } = await renderPage(folder)

    const dd = container.querySelector('dd[data-field="holding_cost"]')
    expect(dd).not.toBeNull()
    expect(dd!.textContent).toBe('not entered')
    // In particular: holding cost is never aging-days x a rate, and never $0.
    expect(dd!.textContent).not.toContain('$')
    expect(dd!.textContent).not.toMatch(/\d/)
  })

  it.each(vehicles.map((v) => [v.folderName]))('%s renders every required input as "not entered", never $0.00', async (folder) => {
    const { container } = await renderPage(folder)

    for (const key of REQUIRED_INPUT_FIELDS) {
      const dd = container.querySelector(`dd[data-field="${key}"]`)
      expect(dd).not.toBeNull()
      expect(dd!.textContent).toBe('not entered')
      expect(dd!.textContent).not.toBe('$0.00')
      expect(dd!.textContent).not.toContain('$')
      expect(dd!.textContent).not.toMatch(/\d/)
    }
  })
})
