import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const pathname = vi.hoisted(() => ({ current: '/' }))

vi.mock('next/navigation', () => ({
  usePathname: () => pathname.current,
}))

import SiteHeader from '../app/SiteHeader'
import { metadata } from '../app/layout'

function renderAt(path: string) {
  pathname.current = path
  return render(<SiteHeader />)
}

describe('SiteHeader', () => {
  beforeEach(() => {
    pathname.current = '/'
  })

  it('renders links to / and /vehicles inside the main nav', () => {
    renderAt('/')
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(nav.closest('header')).toHaveClass('site-header')
    expect(screen.getByRole('link', { name: 'Lot Sales Manager' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Inventory' })).toHaveAttribute('href', '/vehicles')
  })

  it('skip link targets #content and comes first', () => {
    const { container } = renderAt('/')
    const skip = screen.getByRole('link', { name: 'Skip to content' })
    expect(skip).toHaveAttribute('href', '#content')
    expect(skip).toHaveClass('skip-link')
    expect(container.querySelector('a')).toBe(skip)
  })

  it('marks Home as current on /', () => {
    renderAt('/')
    expect(screen.getByRole('link', { name: 'Lot Sales Manager' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('link', { name: 'Inventory' })).not.toHaveAttribute('aria-current')
  })

  it.each(['/vehicles', '/vehicles/some-folder'])('marks Inventory as current on %s', (path) => {
    renderAt(path)
    expect(screen.getByRole('link', { name: 'Inventory' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Lot Sales Manager' })).not.toHaveAttribute(
      'aria-current',
    )
  })

  it('does not treat lookalike paths as Inventory', () => {
    renderAt('/vehiclesfoo')
    expect(screen.getByRole('link', { name: 'Inventory' })).not.toHaveAttribute('aria-current')
  })
})

describe('root layout metadata', () => {
  it('uses the title template', () => {
    expect(metadata.title).toEqual({
      default: 'Lot Sales Manager',
      template: '%s · Lot Sales Manager',
    })
    expect(metadata.description).toBeTruthy()
  })
})
