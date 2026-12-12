import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const pathname = vi.hoisted(() => ({ current: '/' }))

vi.mock('next/navigation', () => ({
  usePathname: () => pathname.current,
}))

import SiteHeader, { isInventoryPath } from '../app/SiteHeader'
import { renderToStaticMarkup } from 'react-dom/server'
import RootLayout, { metadata } from '../app/layout'

describe('isInventoryPath', () => {
  it.each([
    ['/vehicles', true],
    ['/vehicles/2005-hyundai-santa-fe', true],
    ['/vehicles/does-not-exist', true],
    ['/', false],
    ['/vehiclesfoo', false],
    ['/some-random-path', false],
    [null, false],
  ] as const)('%s -> %s', (path, expected) => {
    expect(isInventoryPath(path)).toBe(expected)
  })
})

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

  it('separates the page title with U+00B7 middle dot', () => {
    const title = metadata.title as { template: string }
    expect(title.template.charCodeAt(3)).toBe(0x00b7)
    expect(title.template.replace('%s', 'Inventory')).toBe('Inventory \u00b7 Lot Sales Manager')
  })
})

describe('root layout', () => {
  it('renders the header, skip link and a focusable #content wrapper around children', () => {
    pathname.current = '/'
    const html = renderToStaticMarkup(
      <RootLayout>
        <p>child</p>
      </RootLayout>,
    )
    const doc = new DOMParser().parseFromString(html, 'text/html')
    const content = doc.getElementById('content')
    expect(content).not.toBeNull()
    expect(content?.getAttribute('tabindex')).toBe('-1')
    expect(content?.textContent).toBe('child')
    expect(doc.querySelector('a.skip-link')?.getAttribute('href')).toBe('#content')
    expect(doc.querySelector('header.site-header nav a.site-name')?.getAttribute('href')).toBe('/')
    expect(doc.querySelector('html')?.getAttribute('lang')).toBe('en')
  })
})
