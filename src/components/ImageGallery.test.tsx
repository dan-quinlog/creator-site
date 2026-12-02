import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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

describe('ImageGallery lightbox', () => {
  const lightbox = () => screen.queryByRole('dialog')
  const shownSrc = () => lightbox()?.querySelector('img')?.getAttribute('src')

  it('opens the clicked photo larger', async () => {
    const user = userEvent.setup()
    render(<ImageGallery images={urls(3)} title="Deck" />)
    await user.click(screen.getByRole('button', { name: 'View photo 2 of 3 larger' }))

    expect(screen.getByRole('dialog', { name: 'Deck, photo 2 of 3' })).toBeInTheDocument()
    expect(shownSrc()).toBe('/img/1.jpg')
    expect(lightbox()).toHaveTextContent('2 of 3')
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus()
  })

  it('steps through photos with buttons and arrow keys, wrapping at the ends', async () => {
    const user = userEvent.setup()
    render(<ImageGallery images={urls(3)} title="Deck" />)
    await user.click(screen.getByRole('button', { name: 'View photo 3 of 3 larger' }))

    await user.click(screen.getByRole('button', { name: 'Next photo' }))
    expect(shownSrc()).toBe('/img/0.jpg')
    await user.click(screen.getByRole('button', { name: 'Previous photo' }))
    expect(shownSrc()).toBe('/img/2.jpg')

    await user.keyboard('{ArrowLeft}')
    expect(shownSrc()).toBe('/img/1.jpg')
    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(shownSrc()).toBe('/img/0.jpg')
  })

  it('changes photos on a horizontal swipe', () => {
    render(<ImageGallery images={urls(3)} title="Deck" />)
    fireEvent.click(screen.getByRole('button', { name: 'View photo 1 of 3 larger' }))
    const dialog = screen.getByRole('dialog')

    fireEvent.pointerDown(dialog, { clientX: 300 })
    fireEvent.pointerUp(dialog, { clientX: 200 })
    expect(shownSrc()).toBe('/img/1.jpg')

    fireEvent.pointerDown(dialog, { clientX: 100 })
    fireEvent.pointerUp(dialog, { clientX: 130 })
    expect(shownSrc()).toBe('/img/1.jpg') // too short to count

    fireEvent.pointerDown(dialog, { clientX: 100 })
    fireEvent.pointerUp(dialog, { clientX: 220 })
    expect(shownSrc()).toBe('/img/0.jpg')
  })

  it('closes on Escape and returns focus to the photo being viewed', async () => {
    const user = userEvent.setup()
    render(<ImageGallery images={urls(3)} title="Deck" />)
    await user.click(screen.getByRole('button', { name: 'View photo 1 of 3 larger' }))
    await user.keyboard('{ArrowRight}{Escape}')

    expect(lightbox()).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'View photo 2 of 3 larger' })).toHaveFocus()
  })

  it('closes from the close button and the dark background, but not the photo', async () => {
    const user = userEvent.setup()
    render(<ImageGallery images={urls(2)} title="Deck" />)

    await user.click(screen.getByRole('button', { name: 'View photo 1 of 2 larger' }))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(lightbox()).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'View photo 1 of 2 larger' }))
    await user.click(lightbox()!.querySelector('img')!)
    expect(lightbox()).toBeInTheDocument()
    await user.click(lightbox()!)
    expect(lightbox()).not.toBeInTheDocument()
  })

  it('shows a single photo without navigation or a count', async () => {
    const user = userEvent.setup()
    render(<ImageGallery images={urls(1)} title="Deck" />)
    await user.click(screen.getByRole('button', { name: 'View photo 1 of 1 larger' }))

    expect(screen.getByRole('dialog', { name: 'Deck' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Next photo' })).not.toBeInTheDocument()
    await user.keyboard('{ArrowRight}')
    expect(shownSrc()).toBe('/img/0.jpg')
  })
})
