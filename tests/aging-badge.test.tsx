import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import AgingBadge from '../app/vehicles/AgingBadge'
import type { AgingBucket } from '../lib/aging'

afterEach(cleanup)

describe('AgingBadge', () => {
  it.each([
    ['0-30', '0-30 days', 'fresh'],
    ['31-45', '31-45 days', 'amber'],
    ['46-60', '46-60 days', 'orange'],
    ['60+', '60+ days', 'red'],
  ] as Array<[AgingBucket, string, string]>)('%s -> "%s" (%s)', (bucket, label, tone) => {
    const { container } = render(<AgingBadge bucket={bucket} data-field="bucket" />)
    const span = container.querySelector('span')!
    // The text label is always present: color is never the only signal.
    expect(span.textContent).toBe(label)
    expect(span.className).toBe(`aging-badge aging-badge--${tone}`)
    expect(span.getAttribute('data-tone')).toBe(tone)
    // Pass-through attributes (data-field / data-fact) reach the span.
    expect(span.getAttribute('data-field')).toBe('bucket')
  })

  it('appends an extra className without dropping the tone class', () => {
    const { container } = render(<AgingBadge bucket="60+" className="extra" />)
    expect(container.querySelector('span')!.className).toBe('aging-badge aging-badge--red extra')
  })
})
