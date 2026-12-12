import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Page from '../app/page'
import { getAllVehicles } from '../lib/vehicles'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const stat = (c: HTMLElement, name: string) =>
  c.querySelector(`[data-stat="${name}"]`)?.textContent

describe('home page', () => {
  it('renders an h1 heading', () => {
    render(<Page />)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Lot Sales Manager' }),
    ).toBeInTheDocument()
  })

  it('shows the real unit count derived from inventory', () => {
    const { container } = render(<Page />)
    expect(stat(container, 'units')).toBe(String(getAllVehicles().length))
    expect(stat(container, 'units')).toBe('9')
  })

  it('has no stale placeholder or developer text', () => {
    const { container } = render(<Page />)
    const text = container.textContent ?? ''
    expect(text).not.toMatch(/not yet loaded/i)
    expect(text).not.toMatch(/PRD/)
  })

  it('counts all units in 0-30 shortly after intake, with real zeros elsewhere', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(Date.UTC(2026, 11, 11)))
    const { container } = render(<Page />)
    expect(stat(container, 'bucket-0-30')).toBe('9')
    expect(stat(container, 'bucket-31-45')).toBe('0')
    expect(stat(container, 'bucket-46-60')).toBe('0')
    expect(stat(container, 'bucket-60+')).toBe('0')
  })

  it('moves all units to 60+ after 61 days', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(Date.UTC(2027, 1, 7)))
    const { container } = render(<Page />)
    expect(stat(container, 'bucket-60+')).toBe('9')
    expect(stat(container, 'bucket-0-30')).toBe('0')
  })

  it('reports how many units have a price entered', () => {
    const { container } = render(<Page />)
    expect(stat(container, 'priced')).toBe('0 of 9')
  })

  it('links to the vehicles index', () => {
    const { container } = render(<Page />)
    expect(container.querySelector('a[href="/vehicles"]')).not.toBeNull()
    expect(screen.getByRole('link', { name: 'View all 9 vehicles' })).toHaveAttribute(
      'href',
      '/vehicles',
    )
  })

  it('renders no dollar amounts', () => {
    const { container } = render(<Page />)
    expect(container.textContent ?? '').not.toContain('$')
  })
})
