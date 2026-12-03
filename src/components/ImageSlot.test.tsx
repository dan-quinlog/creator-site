import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ImageSlot } from './ImageSlot'

describe('ImageSlot', () => {
  it('renders the image when a src is configured', () => {
    render(<ImageSlot src="/logo.png" alt="Logo" label="Logo or photo" />)
    expect(screen.getByRole('img', { name: 'Logo' })).toHaveAttribute('src', '/logo.png')
  })

  it('renders a labeled placeholder with a size hint when no src is set', () => {
    render(<ImageSlot alt="" label="Banner image" sizeHint="1600 × 400" />)
    const placeholder = screen.getByRole('img', { name: 'Banner image placeholder' })
    expect(placeholder).toHaveTextContent('Banner image')
    expect(placeholder).toHaveTextContent('1600 × 400')
  })
})
