import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import VehiclePage from '../app/vehicles/[folder]/page'
import { getAllVehicles } from '../lib/vehicles'

async function renderPage(folder: string) {
  return render(await VehiclePage({ params: Promise.resolve({ folder }) }))
}

describe('vehicle page margin rows', () => {
  const vehicles = getAllVehicles()

  it('covers all 9 vehicles', () => {
    expect(vehicles).toHaveLength(9)
  })

  it.each(vehicles.map((v) => [v.folderName]))('%s shows not entered for calculated rows', async (folder) => {
    const { container } = await renderPage(folder)
    for (const key of ['all_in_cost', 'front_gross']) {
      const dd = container.querySelector(`dd[data-calc="${key}"]`)
      expect(dd).not.toBeNull()
      expect(dd!.textContent).toBe('not entered')
      expect(dd!.textContent).not.toContain('$')
      expect(dd!.textContent).not.toMatch(/\d/)
    }
    expect(container.querySelectorAll('dd[data-field]')).toHaveLength(8)
  })
})
