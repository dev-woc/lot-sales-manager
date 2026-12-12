import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeAll, describe, expect, it } from 'vitest'
import PhotoGallery, {
  GALLERY_TILE_SIZES,
  type GalleryPhoto,
} from '../app/vehicles/[folder]/PhotoGallery'

// jsdom may not implement the modal dialog API; polyfill just enough of it.
beforeAll(() => {
  const proto = HTMLDialogElement.prototype as HTMLDialogElement & {
    showModal?: () => void
    close?: () => void
  }
  if (typeof proto.showModal !== 'function') {
    proto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
  }
  if (typeof proto.close !== 'function') {
    proto.close = function (this: HTMLDialogElement) {
      if (!this.hasAttribute('open')) return
      this.removeAttribute('open')
      this.dispatchEvent(new Event('close'))
    }
  }
})

const photo = (nn: string, i: number): GalleryPhoto => ({
  src: `/a/${nn}.jpg?w=300`,
  srcSet: [200, 300, 400, 800].map((w) => `/a/${nn}.jpg?w=${w} ${w}w`).join(', '),
  fullSrc: `/a/${nn}.jpg?w=1600`,
  alt: `Car photo ${i} of 3`,
})
const photos: GalleryPhoto[] = [photo('01', 1), photo('02', 2), photo('03', 3)]

function setup() {
  const utils = render(<PhotoGallery title="2020 Honda Pilot" photos={photos} />)
  const dialog = utils.container.querySelector('dialog') as HTMLDialogElement
  const thumbs = screen.getAllByRole('button', { name: /View photo \d of 3/ })
  return { ...utils, dialog, thumbs }
}

function openAt(thumbs: HTMLElement[], i: number) {
  act(() => {
    thumbs[i].focus()
  })
  fireEvent.click(thumbs[i])
}

describe('PhotoGallery', () => {
  it('renders each thumbnail as a labelled button', () => {
    const { thumbs } = setup()
    expect(thumbs).toHaveLength(3)
    thumbs.forEach((btn, i) => {
      expect(btn.tagName).toBe('BUTTON')
      expect(btn).toHaveAttribute('type', 'button')
      expect(btn).toHaveAccessibleName(`View photo ${i + 1} of 3`)
    })
    expect(screen.getByText('3 photos')).toBeInTheDocument()
  })

  it('renders exactly 3 lazy images in order and starts closed', () => {
    const { container, dialog } = setup()
    const imgs = container.querySelectorAll(
      'section[aria-label="Photo gallery"] img',
    )
    expect(imgs).toHaveLength(3)
    expect(Array.from(imgs).map((img) => img.getAttribute('src'))).toEqual([
      '/a/01.jpg?w=300',
      '/a/02.jpg?w=300',
      '/a/03.jpg?w=300',
    ])
    imgs.forEach((img, i) => {
      expect(img).toHaveAttribute('loading', 'lazy')
      expect(img).toHaveAttribute('srcset', photos[i].srcSet)
      expect(img).toHaveAttribute('sizes', GALLERY_TILE_SIZES)
      expect(img).toHaveAttribute('decoding', 'async')
    })
    // The 1600px lightbox image is never requested while closed.
    expect(container.innerHTML).not.toContain('w=1600')
    expect(dialog).not.toHaveAttribute('open')
    expect(dialog).toBeEmptyDOMElement()
    expect(dialog).toHaveAttribute('aria-label', '2020 Honda Pilot photo viewer')
  })

  it('opens the lightbox on the clicked photo', () => {
    const { dialog, thumbs } = setup()
    openAt(thumbs, 1)
    expect(dialog).toHaveAttribute('open')
    const full = dialog.querySelector('img.lightbox-img')
    expect(full).toHaveAttribute('src', '/a/02.jpg?w=1600')
    expect(full).not.toHaveAttribute('srcset')
    expect(full).not.toHaveAttribute('loading')
    expect(within(dialog).getByText('Photo 2 of 3')).toBeInTheDocument()
  })

  it('navigates with arrow keys and wraps both ways', () => {
    const { dialog, thumbs } = setup()
    openAt(thumbs, 1)
    fireEvent.keyDown(dialog, { key: 'ArrowRight' })
    expect(within(dialog).getByText('Photo 3 of 3')).toBeInTheDocument()
    fireEvent.keyDown(dialog, { key: 'ArrowRight' })
    expect(within(dialog).getByText('Photo 1 of 3')).toBeInTheDocument()
    expect(dialog.querySelector('img.lightbox-img')).toHaveAttribute(
      'src',
      '/a/01.jpg?w=1600',
    )
    fireEvent.keyDown(dialog, { key: 'ArrowLeft' })
    expect(within(dialog).getByText('Photo 3 of 3')).toBeInTheDocument()
    fireEvent.keyDown(dialog, { key: 'ArrowLeft' })
    expect(within(dialog).getByText('Photo 2 of 3')).toBeInTheDocument()
  })

  it('navigates with the Previous/Next buttons and wraps', () => {
    const { dialog, thumbs } = setup()
    openAt(thumbs, 0)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Previous photo' }))
    expect(within(dialog).getByText('Photo 3 of 3')).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Next photo' }))
    expect(within(dialog).getByText('Photo 1 of 3')).toBeInTheDocument()
  })

  it('closes on Escape and returns focus to the opening thumbnail', () => {
    const { dialog, thumbs } = setup()
    openAt(thumbs, 1)
    act(() => {
      within(dialog).getByRole('button', { name: 'Next photo' }).focus()
    })
    fireEvent.keyDown(dialog, { key: 'Escape' })
    expect(dialog).not.toHaveAttribute('open')
    expect(dialog).toBeEmptyDOMElement()
    expect(document.activeElement).toBe(thumbs[1])
  })

  it('closes via the Close button and returns focus to the opening thumbnail', () => {
    const { dialog, thumbs } = setup()
    openAt(thumbs, 2)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(dialog).not.toHaveAttribute('open')
    expect(dialog).toBeEmptyDOMElement()
    expect(document.activeElement).toBe(thumbs[2])
  })

  it('runs the same cleanup when the native close event fires', () => {
    const { dialog, thumbs } = setup()
    openAt(thumbs, 0)
    act(() => {
      dialog.close()
    })
    expect(dialog).not.toHaveAttribute('open')
    expect(dialog).toBeEmptyDOMElement()
    expect(document.activeElement).toBe(thumbs[0])
  })

  it('moves to the next photo on a left swipe and back on a right swipe', () => {
    const { dialog, thumbs } = setup()
    openAt(thumbs, 0)
    fireEvent.pointerDown(dialog, { clientX: 200 })
    fireEvent.pointerUp(dialog, { clientX: 50 })
    expect(within(dialog).getByText('Photo 2 of 3')).toBeInTheDocument()
    fireEvent.pointerDown(dialog, { clientX: 50 })
    fireEvent.pointerUp(dialog, { clientX: 200 })
    expect(within(dialog).getByText('Photo 1 of 3')).toBeInTheDocument()
    // Below the 50px threshold: no navigation.
    fireEvent.pointerDown(dialog, { clientX: 100 })
    fireEvent.pointerUp(dialog, { clientX: 80 })
    expect(within(dialog).getByText('Photo 1 of 3')).toBeInTheDocument()
  })
})
