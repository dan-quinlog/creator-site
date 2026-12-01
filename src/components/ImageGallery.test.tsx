import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ImageGallery } from './ImageGallery'

const urls = (n: number) => Array.from({ length: n }, (_, i) => `/img/${i}.jpg`)

describe('ImageGallery', () => {
  it('renders nothing when there are no images', () => {
    const { container } = render(<ImageGallery images={[]} title="Deck" />)
    expect(container).toBeEmptyDOMElement()
  })

  it.each([1, 2, 3, 4])('uses the %i-image layout', (n) => {
    render(<ImageGallery images={urls(n)} title="Deck" />)
    expect(screen.getByTestId('gallery')).toHaveClass(`gallery--${n}`)
    expect(screen.getAllByRole('img')).toHaveLength(n)
  })

  it('shows at most 4 images', () => {
    render(<ImageGallery images={urls(6)} title="Deck" />)
    expect(screen.getAllByRole('img')).toHaveLength(4)
    expect(screen.getByTestId('gallery')).toHaveClass('gallery--4')
  })

  it('gives each image descriptive alt text and lazy loading', () => {
    render(<ImageGallery images={urls(2)} title="Deck" />)
    const second = screen.getByRole('img', { name: 'Deck, photo 2 of 2' })
    expect(second).toHaveAttribute('loading', 'lazy')
  })
})
