import type { ReactNode } from 'react'
import './Layout.css'

interface LayoutProps {
  banner: ReactNode
  left: ReactNode
  center: ReactNode
  right: ReactNode
}

/**
 * Page grid.
 *  - Under 760px: one column, business info above the feed.
 *  - 760–1099px: business info | feed.
 *  - 1100px and up: business info | feed | contact CTA, sidebars sticky.
 */
export function Layout({ banner, left, center, right }: LayoutProps) {
  return (
    <>
      {banner}
      <div className="page">
        <div className="page__left">{left}</div>
        <div className="page__center">{center}</div>
        <div className="page__right">{right}</div>
      </div>
    </>
  )
}
