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

describe('ImageGallery photo viewer', () => {
  const viewer = () => screen.queryByRole('dialog')
  const shownSrc = () => viewer()?.querySelector('.photo-viewer__image')?.getAttribute('src')
  const details = <p>Post details here</p>

  it('opens the clicked photo with the post details beside it', async () => {
    const user = userEvent.setup()
    render(<ImageGallery images={urls(3)} title="Deck" details={details} />)
    await user.click(screen.getByRole('button', { name: 'View photo 2 of 3' }))

    const dialog = screen.getByRole('dialog', { name: 'Deck, photo 2 of 3' })
    expect(shownSrc()).toBe('/img/1.jpg')
    expect(dialog).toHaveTextContent('2 / 3')
    expect(dialog).toHaveTextContent('Post details here')
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus()
  })

  it('keeps the grid intact: every photo stays inside its frame button', () => {
    render(<ImageGallery images={urls(4)} title="Deck" />)
    const items = screen.getAllByRole('button', { name: /View photo/ })
    expect(items).toHaveLength(4)
    for (const item of items) expect(item).toHaveClass('gallery__item')
  })

  it('steps through photos with buttons and arrow keys, wrapping at the ends', async () => {
    const user = userEvent.setup()
    render(<ImageGallery images={urls(3)} title="Deck" />)
    await user.click(screen.getByRole('button', { name: 'View photo 3 of 3' }))

    await user.click(screen.getByRole('button', { name: 'Next photo' }))
    expect(shownSrc()).toBe('/img/0.jpg')
    await user.click(screen.getByRole('button', { name: 'Previous photo' }))
    expect(shownSrc()).toBe('/img/2.jpg')

    await user.keyboard('{ArrowLeft}')
    expect(shownSrc()).toBe('/img/1.jpg')
    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(shownSrc()).toBe('/img/0.jpg')
  })

  it('leaves arrow keys alone while focus is in the post panel', async () => {
    const user = userEvent.setup()
    render(<ImageGallery images={urls(3)} title="Deck" details={<button type="button">Panel control</button>} />)
    await user.click(screen.getByRole('button', { name: 'View photo 1 of 3' }))
    screen.getByRole('button', { name: 'Panel control' }).focus()
    await user.keyboard('{ArrowRight}')
    expect(shownSrc()).toBe('/img/0.jpg')
  })

  it('changes photos on a horizontal swipe across the photo', () => {
    render(<ImageGallery images={urls(3)} title="Deck" />)
    fireEvent.click(screen.getByRole('button', { name: 'View photo 1 of 3' }))
    const stage = viewer()!.querySelector('.photo-viewer__stage')!

    fireEvent.pointerDown(stage, { clientX: 300 })
    fireEvent.pointerUp(stage, { clientX: 200 })
    expect(shownSrc()).toBe('/img/1.jpg')

    fireEvent.pointerDown(stage, { clientX: 100 })
    fireEvent.pointerUp(stage, { clientX: 130 })
    expect(shownSrc()).toBe('/img/1.jpg') // too short to count

    fireEvent.pointerDown(stage, { clientX: 100 })
    fireEvent.pointerUp(stage, { clientX: 220 })
    expect(shownSrc()).toBe('/img/0.jpg')
  })

  it('closes with the × button or Escape and returns focus to the photo last shown', async () => {
    const user = userEvent.setup()
    render(<ImageGallery images={urls(3)} title="Deck" />)

    await user.click(screen.getByRole('button', { name: 'View photo 1 of 3' }))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(viewer()).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'View photo 1 of 3' }))
    await user.keyboard('{ArrowRight}{Escape}')
    expect(viewer()).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'View photo 2 of 3' })).toHaveFocus()
  })

  it('shows a single photo without navigation or a count', async () => {
    const user = userEvent.setup()
    render(<ImageGallery images={urls(1)} title="Deck" />)
    await user.click(screen.getByRole('button', { name: 'View photo 1 of 1' }))

    expect(screen.getByRole('dialog', { name: 'Deck' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Next photo' })).not.toBeInTheDocument()
    expect(viewer()).not.toHaveTextContent('1 / 1')
  })
})
