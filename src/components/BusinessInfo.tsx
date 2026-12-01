import type { BusinessConfig } from '../config/business'
import { ImageSlot } from './ImageSlot'
import './Sidebar.css'

export function BusinessInfo({ business }: { business: BusinessConfig }) {
  return (
    <aside className="sidebar business-info card" aria-label="About the business">
      <ImageSlot
        src={business.images.profile}
        alt={`${business.name} logo`}
        label="Logo or photo"
        sizeHint="400 × 400"
        className="business-info__image"
      />
      <h2>{business.name}</h2>
      <p>{business.about}</p>

      <section aria-labelledby="hours-heading">
        <h3 id="hours-heading">Hours</h3>
        <dl className="business-info__hours">
          {business.hours.map((h) => (
            <div key={h.days}>
              <dt>{h.days}</dt>
              <dd>{h.time}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="contact-info-heading">
        <h3 id="contact-info-heading">Find us</h3>
        {business.address && (
          <address>
            {business.address.map((line) => (
              <div key={line}>{line}</div>
            ))}
          </address>
        )}
        {business.phone && (
          <p>
            <a href={`tel:${business.phone.replace(/[^\d+]/g, '')}`}>{business.phone}</a>
          </p>
        )}
        {business.email && (
          <p>
            <a href={`mailto:${business.email}`}>{business.email}</a>
          </p>
        )}
      </section>

      {business.socials.length > 0 && (
        <ul className="business-info__socials">
          {business.socials.map((s) => (
            <li key={s.label}>
              <a href={s.url}>{s.label}</a>
            </li>
          ))}
        </ul>
      )}
    </aside>
  )
}
