import type { BusinessConfig } from '../config/business'
import { ImageSlot } from './ImageSlot'
import './Sidebar.css'

interface ContactCtaProps {
  business: BusinessConfig
  onContact: () => void
}

/** Right-column call to action. Hidden on narrow screens, where ContactFab takes over. */
export function ContactCta({ business, onContact }: ContactCtaProps) {
  return (
    <aside className="sidebar contact-cta card" aria-label="Contact">
      <ImageSlot
        src={business.images.cta}
        alt=""
        label="Call-to-action image"
        sizeHint="600 × 450"
        className="contact-cta__image"
      />
      <h2>{business.cta.heading}</h2>
      <p>{business.cta.text}</p>
      <button type="button" className="button contact-cta__button" onClick={onContact}>
        {business.cta.buttonLabel}
      </button>
    </aside>
  )
}

/** Floating contact button for narrow screens. */
export function ContactFab({ label, onContact }: { label: string; onContact: () => void }) {
  return (
    <button type="button" className="button contact-fab" onClick={onContact}>
      {label}
    </button>
  )
}
