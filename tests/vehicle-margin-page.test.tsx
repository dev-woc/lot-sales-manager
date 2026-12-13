import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import VehiclePage from '../app/vehicles/[folder]/page'
import { getAllVehicles } from '../lib/vehicles'

// The seed data has every cost input null, so the suite above only ever
// exercises the page's all-missing branch. That leaves the other half of
// acceptance (a) unproven at the UI level: that the page actually *computes*
// and renders front gross once every input is entered. A page that hardcoded
// "not entered" would satisfy every test above, so we render two synthetic
// fixtures here -- one complete, one missing exactly one cost input -- to pin
// the real behaviour.
//
// These are test fixtures only. No seed row, manifest or data file is touched,
// and nothing here is written back to the app.
const fixtures = vi.hoisted(() => {
  const photos = [
    { filename: '01.jpg', bytes: 111, position: 1 },
    { filename: '02.jpg', bytes: 222, position: 2 },
  ]
  // vin / mileage / condition_notes stay null: this fixture exists to exercise
  // the margin rows, and inventing vehicle identity data would be exactly the
  // fabrication the feature forbids.
  const FULL = {
    folderName: 'way130-fixture-complete',
    year: 2020,
    make: 'Honda',
    model: 'Pilot',
    trim: 'EX-L',
    photos,
    vin: null,
    mileage: null,
    condition_notes: null,
    price_cents: 1000000,
    purchase_price_cents: 500000,
    auction_fee_cents: 50000,
    transport_cost_cents: 30000,
    recon_cost_cents: 40000,
    holding_cost_cents: 20000,
  }
  const ONE_MISSING = {
    ...FULL,
    folderName: 'way130-fixture-one-missing',
    holding_cost_cents: null,
  }
  // Price is $500 below all-in cost ($6,400), so front gross is -$500.
  // Mileage is set here only to pin the "123,456 mi" format at the UI level.
  const LOSS = {
    ...FULL,
    folderName: 'way161-fixture-loss',
    mileage: 123456,
    price_cents: 590000,
  }
  // Price is 49 cents below all-in cost: a sub-$1 loss.
  const SMALL_LOSS = {
    ...FULL,
    folderName: 'way161-fixture-small-loss',
    price_cents: 639951,
  }
  return {
    FULL,
    ONE_MISSING,
    LOSS,
    SMALL_LOSS,
    byFolder: {
      [FULL.folderName]: FULL,
      [ONE_MISSING.folderName]: ONE_MISSING,
      [LOSS.folderName]: LOSS,
      [SMALL_LOSS.folderName]: SMALL_LOSS,
    } as Record<string, unknown>,
  }
})

vi.mock('../lib/vehicles', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/vehicles')>()
  return {
    ...actual,
    // Fixtures win for their two synthetic folder names; every real folder
    // still resolves through the real lookup, so the seed-data tests above
    // are unaffected.
    getVehicle: (folder: string) =>
      (fixtures.byFolder[folder] ?? actual.getVehicle(folder)) as ReturnType<
        typeof actual.getVehicle
      >,
  }
})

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
    expect(['$0', '$0.00']).not.toContain(dd!.textContent)
    expect(dd!.textContent).not.toContain('$')
    expect(dd!.textContent).not.toMatch(/\d/)
  })

  // Acceptance (a), positive half: with every input entered the page renders a
  // real computed figure -- not the placeholder. Without this, "the UI shows
  // not entered when something is missing" is satisfied by a page that shows
  // "not entered" unconditionally.
  it('renders computed all-in cost and front gross when every input is entered', async () => {
    const { container } = await renderPage(fixtures.FULL.folderName)

    // price 1,000,000 - (500,000 + 50,000 + 30,000 + 40,000 + 20,000) = 360,000
    const allIn = container.querySelector('dd[data-calc="all_in_cost"]')
    const frontGross = container.querySelector('dd[data-calc="front_gross"]')
    expect(allIn?.textContent).toBe('$6,400')
    expect(frontGross?.textContent).toBe('$3,600')
    expect(frontGross?.textContent).not.toBe('not entered')
    // A positive front gross is not flagged as a loss.
    expect(frontGross?.classList.contains('loss')).toBe(false)
    expect(frontGross?.hasAttribute('data-loss')).toBe(false)

    // Each entered field renders its own real amount, including holding cost.
    expect(
      container.querySelector('dd[data-field="holding_cost"]')?.textContent,
    ).toBe('$200')
    expect(container.querySelector('dd[data-field="price"]')?.textContent).toBe(
      '$10,000',
    )
    expect(container.querySelector('dd[data-fact="price"]')?.textContent).toBe(
      '$10,000',
    )
    for (const [key, out] of [
      ['purchase_price', '$5,000'],
      ['auction_fee', '$500'],
      ['transport_cost', '$300'],
      ['recon_cost', '$400'],
    ]) {
      expect(container.querySelector(`dd[data-field="${key}"]`)?.textContent, key).toBe(out)
    }
  })

  it('flags a negative front gross as a loss', async () => {
    const { container } = await renderPage(fixtures.LOSS.folderName)

    expect(container.querySelector('dd[data-calc="all_in_cost"]')?.textContent).toBe('$6,400')
    const frontGross = container.querySelector('dd[data-calc="front_gross"]')!
    expect(frontGross.textContent).toBe('-$500')
    expect(frontGross.classList.contains('loss')).toBe(true)
    expect(frontGross.getAttribute('data-loss')).toBe('true')
    // The cost rows themselves are not loss-styled.
    expect(container.querySelector('dd[data-calc="all_in_cost"]')?.classList.contains('loss')).toBe(false)
  })

  it('shows a minus sign for a sub-$1 loss styled as a loss', async () => {
    const { container } = await renderPage(fixtures.SMALL_LOSS.folderName)

    const frontGross = container.querySelector('dd[data-calc="front_gross"]')!
    expect(frontGross.textContent).toBe('-$0')
    expect(frontGross.textContent!.startsWith('-')).toBe(true)
    expect(frontGross.classList.contains('loss')).toBe(true)
    expect(frontGross.getAttribute('data-loss')).toBe('true')
  })

  it('renders entered mileage with thousands separators and a unit', async () => {
    const { container } = await renderPage(fixtures.LOSS.folderName)
    expect(container.querySelector('dd[data-field="mileage"]')?.textContent).toBe('123,456 mi')
    expect(container.querySelector('dd[data-fact="mileage"]')?.textContent).toBe('123,456 mi')
  })

  // Acceptance (a), negative half, at the UI level: dropping exactly ONE of the
  // 5 cost inputs must blank both calculated rows. This is the case the seed
  // data cannot reach, since there every input is already missing.
  it('renders "not entered" for both calculated rows when exactly one input is missing', async () => {
    const { container } = await renderPage(fixtures.ONE_MISSING.folderName)

    for (const key of CALC_FIELDS) {
      const dd = container.querySelector(`dd[data-calc="${key}"]`)
      expect(dd).not.toBeNull()
      expect(dd!.textContent).toBe('not entered')
      expect(dd!.classList.contains('loss')).toBe(false)
      // Never a partial estimate presented as real: no currency, no digits.
      expect(dd!.textContent).not.toContain('$')
      expect(dd!.textContent).not.toMatch(/\d/)
    }

    // The one missing input is the placeholder; the other four still show
    // their entered amounts -- missing data is never coerced to $0.00, and
    // present data is never blanked either.
    expect(
      container.querySelector('dd[data-field="holding_cost"]')?.textContent,
    ).toBe('not entered')
    for (const key of ['purchase_price', 'auction_fee', 'transport_cost', 'recon_cost']) {
      const dd = container.querySelector(`dd[data-field="${key}"]`)
      expect(dd!.textContent, key).toContain('$')
      expect(dd!.textContent, key).not.toBe('not entered')
      expect(dd!.textContent, key).not.toBe('$0.00')
      expect(dd!.textContent, key).not.toBe('$0')
    }

    const text = container.textContent ?? ''
    expect(text).not.toContain('null')
    expect(text).not.toContain('undefined')
  })

  it.each(vehicles.map((v) => [v.folderName]))('%s renders every required input as "not entered", never $0.00 or $0', async (folder) => {
    const { container } = await renderPage(folder)

    for (const key of REQUIRED_INPUT_FIELDS) {
      const dd = container.querySelector(`dd[data-field="${key}"]`)
      expect(dd).not.toBeNull()
      expect(dd!.textContent).toBe('not entered')
      expect(dd!.textContent).not.toBe('$0.00')
      expect(dd!.textContent).not.toBe('$0')
      expect(dd!.textContent).not.toContain('$')
      expect(dd!.textContent).not.toMatch(/\d/)
    }
  })
})
