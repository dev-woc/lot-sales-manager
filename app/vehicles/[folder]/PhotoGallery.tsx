'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  SyntheticEvent,
} from 'react'
import './gallery.css'

/**
 * One gallery photo. URLs are built server-side by page.tsx:
 * - `src`/`srcSet`: resized thumbnails (`?w=` <= 800, never the original)
 * - `fullSrc`: the lightbox image (`?w=1600`), only fetched once opened
 */
export type GalleryPhoto = {
  src: string
  srcSet: string
  fullSrc: string
  alt: string
}

/**
 * Rendered tile width per breakpoint. Must track gallery.css
 * (`repeat(auto-fill, minmax(min(9rem, 100%), 1fr))`, 0.5rem gap) inside
 * `main.vehicle-detail` (app/globals.css: 1rem padding <=767px, 1.5rem
 * above, max-width 72rem). Content width W = vw - 2rem below 768px.
 * - <=327px: 1 column, tile = W
 * - 328-479px: 2 columns, tile = (W - 0.5rem) / 2 (max ~220px)
 * - 480-631px: 3 columns, tile = (W - 1rem) / 3 (max ~194px)
 * - 632-767px: 4 columns, tile = (W - 1.5rem) / 4 (max ~182px)
 * - >=768px: 4-7 columns, tiles 144-182px, so a fixed 11.5rem upper bound.
 */
export const GALLERY_TILE_SIZES =
  '(max-width: 327px) calc(100vw - 2rem), ' +
  '(max-width: 479px) calc(50vw - 1.25rem), ' +
  '(max-width: 631px) calc(33.33vw - 1rem), ' +
  '(max-width: 767px) calc(25vw - 0.875rem), ' +
  '11.5rem'

/** Minimum horizontal pointer travel (px) that counts as a swipe. */
const SWIPE_THRESHOLD = 50

function openDialog(dialog: HTMLDialogElement) {
  if (dialog.open) return
  if (typeof dialog.showModal === 'function') {
    dialog.showModal()
  } else {
    dialog.setAttribute('open', '')
  }
}

function closeDialog(dialog: HTMLDialogElement) {
  if (!dialog.open && !dialog.hasAttribute('open')) return
  if (typeof dialog.close === 'function') {
    dialog.close()
  } else {
    dialog.removeAttribute('open')
  }
}

export default function PhotoGallery({
  title,
  photos,
}: {
  title: string
  photos: GalleryPhoto[]
}) {
  const n = photos.length
  const [index, setIndex] = useState<number | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const triggerRefs = useRef<(HTMLButtonElement | null)[]>([])
  // Index of the thumbnail that opened the lightbox, so focus can return to it.
  const triggerIndex = useRef<number | null>(null)
  const pointerStartX = useRef<number | null>(null)

  // Open the native modal once a photo is selected (after the content renders).
  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && index !== null) openDialog(dialog)
  }, [index])

  /**
   * Shared, idempotent cleanup. Runs for the Close button, our Escape handler,
   * backdrop clicks and the native `close`/`cancel` events.
   */
  const closeLightbox = useCallback(() => {
    const dialog = dialogRef.current
    if (dialog) closeDialog(dialog)
    setIndex(null)
    const t = triggerIndex.current
    triggerIndex.current = null
    pointerStartX.current = null
    if (t !== null) triggerRefs.current[t]?.focus()
  }, [])

  const show = useCallback(
    (delta: number) => {
      if (n === 0) return
      setIndex((i) => (i === null ? i : (i + delta + n) % n))
    },
    [n],
  )

  function openAt(i: number) {
    triggerIndex.current = i
    setIndex(i)
  }

  function onKeyDown(e: ReactKeyboardEvent<HTMLDialogElement>) {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      show(1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      show(-1)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      closeLightbox()
    }
  }

  function onCancel(e: SyntheticEvent<HTMLDialogElement>) {
    e.preventDefault()
    closeLightbox()
  }

  function onPointerDown(e: ReactPointerEvent<HTMLDialogElement>) {
    pointerStartX.current = e.clientX
  }

  function onPointerUp(e: ReactPointerEvent<HTMLDialogElement>) {
    const start = pointerStartX.current
    pointerStartX.current = null
    if (start === null) return
    const dx = e.clientX - start
    if (dx <= -SWIPE_THRESHOLD) show(1)
    else if (dx >= SWIPE_THRESHOLD) show(-1)
  }

  function onClick(e: ReactMouseEvent<HTMLDialogElement>) {
    // A click whose target is the <dialog> itself landed on the backdrop/padding.
    if (e.target === e.currentTarget) closeLightbox()
  }

  const current = index !== null ? photos[index] : undefined

  return (
    <>
      <section aria-label="Photo gallery">
        <p className="muted">{`${n} photos`}</p>
        <ul className="gallery">
          {photos.map((photo, i) => (
            <li key={`${photo.src}-${i}`}>
              <button
                type="button"
                className="gallery-thumb"
                aria-label={`View photo ${i + 1} of ${n}`}
                ref={(el) => {
                  triggerRefs.current[i] = el
                }}
                onClick={() => openAt(i)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.src}
                  srcSet={photo.srcSet}
                  sizes={GALLERY_TILE_SIZES}
                  width={400}
                  height={300}
                  alt={photo.alt}
                  loading="lazy"
                  decoding="async"
                />
              </button>
            </li>
          ))}
        </ul>
      </section>
      <dialog
        ref={dialogRef}
        className="lightbox"
        aria-label={`${title} photo viewer`}
        onKeyDown={onKeyDown}
        onClose={closeLightbox}
        onCancel={onCancel}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onClick={onClick}
      >
        {index !== null && current ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="lightbox-img"
              src={current.fullSrc}
              alt={current.alt}
              draggable={false}
            />
            <div className="lightbox-toolbar">
              <button
                type="button"
                className="lightbox-btn"
                aria-label="Previous photo"
                onClick={() => show(-1)}
              >
                ‹
              </button>
              <p className="lightbox-counter" aria-live="polite">
                {`Photo ${index + 1} of ${n}`}
              </p>
              <button
                type="button"
                className="lightbox-btn"
                aria-label="Next photo"
                onClick={() => show(1)}
              >
                ›
              </button>
              <button
                type="button"
                className="lightbox-btn lightbox-close"
                aria-label="Close"
                onClick={closeLightbox}
              >
                ×
              </button>
            </div>
          </>
        ) : null}
      </dialog>
    </>
  )
}
