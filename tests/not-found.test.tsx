import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import NotFound, { metadata } from '../app/not-found'
import VehicleNotFound, * as vehicleNotFoundModule from '../app/vehicles/[folder]/not-found'

describe('not-found pages', () => {
  it.each([
    ['root', NotFound, 'Page not found'],
    ['vehicle', VehicleNotFound, 'Vehicle not found'],
  ] as const)('%s not-found has h1 and link to /vehicles', (_name, Component, heading) => {
    const { container } = render(<Component />)
    expect(container.querySelector('main h1')?.textContent).toBe(heading)
    expect(container.querySelector('a[href="/vehicles"]')).not.toBeNull()
  })

  it.each([
    ['root', NotFound],
    ['vehicle', VehicleNotFound],
  ] as const)('%s not-found is styled with .not-found and a .button-link to /vehicles', (_n, Component) => {
    const { container } = render(<Component />)
    const wrapper = container.querySelector('.not-found')
    expect(wrapper).not.toBeNull()
    const button = wrapper?.querySelector('a.button-link')
    expect(button?.getAttribute('href')).toBe('/vehicles')
  })

  it('root not-found title contains "Not found"', () => {
    expect(metadata.title).toBe('Not found')
  })

  it('nested vehicle not-found has no metadata export (Next 16 supports it only at the root)', () => {
    expect(Object.keys(vehicleNotFoundModule)).not.toContain('metadata')
    expect(Object.keys(vehicleNotFoundModule)).not.toContain('generateMetadata')
  })
})
