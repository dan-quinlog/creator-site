import { type KeyboardEvent, type PointerEvent, type ReactNode, useEffect, useRef } from 'react'
import './PhotoViewer.css'

interface PhotoViewerProps {
  images: string[]
  title: string
  index: number
  onIndexChange: (index: number) => void
  onClose: () => void
  /** The post content shown beside the photo (title, description, tags, reactions). */
  children?: ReactNode
}

/** Horizontal drag distance (px) that counts as a swipe. */
const SWIPE_THRESHOLD = 50

/**
 * Facebook/Twitter-style photo viewer: a dark slideshow of the post's photos (uncropped) with the
 * post itself in a side panel (below the photo on phones). Built on a native modal <dialog>, so
 * focus is trapped and the page behind is inert. Close with the × button or Escape.
 */
export function PhotoViewer({ images, title, index, onIndexChange, onClose, children }: PhotoViewerProps) {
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
      return
    }
    // Arrow keys page photos unless the visitor is typing or using a control in the panel.
    const target = event.target as HTMLElement
    if (count < 2 || target.closest('.photo-viewer__panel')) return
    if (event.key === 'ArrowRight') go(1)
    else if (event.key === 'ArrowLeft') go(-1)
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
      className="photo-viewer"
      aria-label={label}
      // Native Escape handling: keep React state in charge of closing.
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onKeyDown={onKeyDown}
    >
      <div className="photo-viewer__stage" onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
        <img className="photo-viewer__image" src={images[index]} alt={label} draggable={false} />
        {count > 1 && (
          <>
            <button
              type="button"
              className="photo-viewer__nav photo-viewer__nav--prev"
              aria-label="Previous photo"
              onClick={() => go(-1)}
            >
              ‹
            </button>
            <button
              type="button"
              className="photo-viewer__nav photo-viewer__nav--next"
              aria-label="Next photo"
              onClick={() => go(1)}
            >
              ›
            </button>
            <p className="photo-viewer__count" aria-hidden="true">
              {index + 1} / {count}
            </p>
          </>
        )}
        <button type="button" className="photo-viewer__close" aria-label="Close" autoFocus onClick={onClose}>
          ×
        </button>
      </div>
      {children && <div className="photo-viewer__panel">{children}</div>}
    </dialog>
  )
}
