/// <reference types="vitest/globals" />
import { render, screen } from '@testing-library/react'
import Page from '../app/page'

describe('home page', () => {
  it('renders an h1 heading', () => {
    render(<Page />)
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
  })

  it('shows a neutral "not yet loaded" empty state', () => {
    render(<Page />)
    expect(
      screen.getByText(/not yet loaded/i),
    ).toBeInTheDocument()
  })

  it('wires the display contract via the "not entered" placeholder', () => {
    render(<Page />)
    expect(screen.getByText(/not entered/i)).toBeInTheDocument()
  })

  it('renders no fabricated vehicle or price data', () => {
    const { container } = render(<Page />)
    const text = container.textContent ?? ''
    expect(text).not.toMatch(/\$\s?\d/)
    expect(text).not.toContain('$')
  })
})
