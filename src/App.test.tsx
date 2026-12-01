import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App', () => {
  it('renders the banner, both sidebars, and the feed', () => {
    render(<App />)
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'About the business' })).toBeInTheDocument()
    // jsdom doesn't apply media queries, so it renders the narrow layout:
    // the right column is hidden and the floating contact button is shown.
    expect(screen.getByRole('complementary', { name: 'Contact', hidden: true })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Contact us' })).toBeVisible()
    expect(screen.getByRole('main', { name: 'Projects' })).toBeInTheDocument()
    expect(screen.getAllByRole('article').length).toBeGreaterThan(0)
  })

  it('shows placeholders for unconfigured branding images', () => {
    render(<App />)
    expect(screen.getByRole('img', { name: 'Banner image placeholder' })).toBeInTheDocument()
  })
})
