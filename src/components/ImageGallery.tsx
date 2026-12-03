import { type ReactNode, useRef, useState } from 'react'
import { MAX_POST_IMAGES } from '../types/post'
import { PhotoViewer } from './PhotoViewer'
import './ImageGallery.css'

interface ImageGalleryProps {
  images: string[]
  /** Used to build alt text, e.g. "Deck rebuild, photo 2 of 3". */
  title: string
  /** The post content shown beside the photo viewer. */
  details?: ReactNode
}

/**
 * Lays out 1–4 images in fixed aspect-ratio frames. Images are cropped with object-fit, so any
 * upload size or shape keeps the same footprint. Clicking one opens the photo viewer.
 */
export function ImageGallery({ images, title, details }: ImageGalleryProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const triggers = useRef<(HTMLButtonElement | null)[]>([])
  const shown = images.slice(0, MAX_POST_IMAGES)
  if (shown.length === 0) return null

  const close = () => {
    const last = openIndex
    setOpenIndex(null)
    // Return focus to the photo last shown, so keyboard users keep their place.
    if (last !== null) triggers.current[last]?.focus()
  }

  return (
    <>
      <div className={`gallery gallery--${shown.length}`} data-testid="gallery">
        {shown.map((src, i) => (
          <button
            key={`${i}-${src}`}
            ref={(el) => {
              triggers.current[i] = el
            }}
            type="button"
            className="gallery__item"
            aria-label={`View photo ${i + 1} of ${shown.length}`}
            onClick={() => setOpenIndex(i)}
          >
            <img src={src} alt={`${title}, photo ${i + 1} of ${shown.length}`} loading="lazy" decoding="async" />
          </button>
        ))}
      </div>
      {openIndex !== null && (
        <PhotoViewer images={shown} title={title} index={openIndex} onIndexChange={setOpenIndex} onClose={close}>
          {details}
        </PhotoViewer>
      )}
    </>
  )
}
