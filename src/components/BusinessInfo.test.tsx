import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { testBusiness } from '../test/fixtures'
import { BusinessInfo } from './BusinessInfo'

describe('BusinessInfo', () => {
  it('shows business details from config', () => {
    render(<BusinessInfo business={testBusiness} />)
    const aside = screen.getByRole('complementary', { name: 'About the business' })
    expect(aside).toHaveTextContent('Fern & Stone')
    expect(aside).toHaveTextContent('Landscaping in the valley.')
    expect(aside).toHaveTextContent('Mon – Fri')
    expect(aside).toHaveTextContent('1 Oak Lane')
  })

  it('links phone and email', () => {
    render(<BusinessInfo business={testBusiness} />)
    expect(screen.getByRole('link', { name: '(555) 123-4567' })).toHaveAttribute('href', 'tel:5551234567')
    expect(screen.getByRole('link', { name: 'hi@fernstone.test' })).toHaveAttribute(
      'href',
      'mailto:hi@fernstone.test',
    )
  })

  it('shows a placeholder when no profile image is configured', () => {
    render(<BusinessInfo business={testBusiness} />)
    expect(screen.getByRole('img', { name: 'Logo or photo placeholder' })).toBeInTheDocument()
  })
})
