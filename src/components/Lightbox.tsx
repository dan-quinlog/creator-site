import { type KeyboardEvent, type PointerEvent, useEffect, useRef } from 'react'
import './Lightbox.css'

interface LightboxProps {
  images: string[]
  title: string
  index: number
  onIndexChange: (index: number) => void
  onClose: () => void
}

/** Horizontal drag distance (px) that counts as a swipe. */
const SWIPE_THRESHOLD = 50

/**
 * Full-screen viewer for a post's photos, shown uncropped. Built on a native modal <dialog>,
 * so focus is trapped and the rest of the page is inert while it's open.
 */
export function Lightbox({ images, title, index, onIndexChange, onClose }: LightboxProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const swipeStart = useRef<number | null>(null)
  const count = images.length

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    // jsdom and very old browsers lack showModal; the open attribute still renders it.
    if (typeof d.showModal === 'function') {
      if (!d.open) d.showModal()
    } else {
      d.setAttribute('open', '')
    }
    return () => {
      if (typeof d.close === 'function' && d.open) d.close()
    }
  }, [])

  const go = (delta: number) => onIndexChange((index + delta + count) % count)

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    } else if (event.key === 'ArrowRight' && count > 1) {
      go(1)
    } else if (event.key === 'ArrowLeft' && count > 1) {
      go(-1)
    }
  }

  const onPointerDown = (event: PointerEvent) => {
    swipeStart.current = event.clientX
  }
  const onPointerUp = (event: PointerEvent) => {
    if (swipeStart.current === null || count < 2) return
    const dx = event.clientX - swipeStart.current
    swipeStart.current = null
    if (Math.abs(dx) >= SWIPE_THRESHOLD) go(dx < 0 ? 1 : -1)
  }

  const label = count > 1 ? `${title}, photo ${index + 1} of ${count}` : title

  return (
    <dialog
      ref={dialog}
      className="lightbox"
      aria-label={label}
      // Native Escape handling: keep React state in charge of closing.
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onKeyDown={onKeyDown}
      // Clicks on the dark area (the dialog itself, not its contents) close it.
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
    >
      <figure className="lightbox__figure" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <img className="lightbox__image" src={images[index]} alt={label} />
        <figcaption className="lightbox__caption">
          {title}
          {count > 1 && <span className="lightbox__count"> · {index + 1} of {count}</span>}
        </figcaption>
      </figure>
      {count > 1 && (
        <>
          <button type="button" className="lightbox__nav lightbox__nav--prev" aria-label="Previous photo" onClick={() => go(-1)}>
            ‹
          </button>
          <button type="button" className="lightbox__nav lightbox__nav--next" aria-label="Next photo" onClick={() => go(1)}>
            ›
          </button>
        </>
      )}
      <button type="button" className="lightbox__close" aria-label="Close" autoFocus onClick={onClose}>
        ×
      </button>
    </dialog>
  )
}
