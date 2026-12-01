import { MAX_POST_IMAGES } from '../types/post'
import './ImageGallery.css'

interface ImageGalleryProps {
  images: string[]
  /** Used to build alt text, e.g. "Deck rebuild, photo 2 of 3". */
  title: string
}

/**
 * Lays out 1–4 images in fixed aspect-ratio frames. Images are cropped with
 * object-fit, so any upload size or shape keeps the same footprint.
 */
export function ImageGallery({ images, title }: ImageGalleryProps) {
  const shown = images.slice(0, MAX_POST_IMAGES)
  if (shown.length === 0) return null

  return (
    <div className={`gallery gallery--${shown.length}`} data-testid="gallery">
      {shown.map((src, i) => (
        <img
          key={`${i}-${src}`}
          src={src}
          alt={`${title}, photo ${i + 1} of ${shown.length}`}
          loading="lazy"
          decoding="async"
        />
      ))}
    </div>
  )
}
