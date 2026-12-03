interface ImageSlotProps {
  src?: string
  alt: string
  /** Shown on the placeholder when no image is configured, e.g. "Banner image". */
  label: string
  /** Recommended size hint shown on the placeholder, e.g. "1600 × 400". */
  sizeHint?: string
  className?: string
}

/** Renders the configured image, or a labeled placeholder when none is set. */
export function ImageSlot({ src, alt, label, sizeHint, className = '' }: ImageSlotProps) {
  if (src) {
    return <img src={src} alt={alt} className={`image-slot ${className}`} />
  }
  return (
    <div role="img" aria-label={`${label} placeholder`} className={`image-slot image-slot--empty ${className}`}>
      <span>{label}</span>
      {sizeHint && <small>{sizeHint}</small>}
    </div>
  )
}
