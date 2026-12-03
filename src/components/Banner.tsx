import type { BusinessConfig } from '../config/business'
import { ImageSlot } from './ImageSlot'
import './Banner.css'

export function Banner({ business }: { business: BusinessConfig }) {
  return (
    <header className="banner">
      <ImageSlot
        src={business.images.banner}
        alt=""
        label="Banner image"
        sizeHint="1600 × 400"
        className="banner__image"
      />
      <div className="banner__title">
        <h1>{business.name}</h1>
        <p>{business.tagline}</p>
      </div>
    </header>
  )
}
