import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { makePost } from '../test/fixtures'
import { PostCard } from './PostCard'

describe('PostCard', () => {
  it('shows the title, date, body, and gallery', () => {
    render(<PostCard post={makePost({ title: 'Cedar beds', body: 'Raised beds.', images: ['/a.jpg'] })} />)

    expect(screen.getByRole('article', { name: 'Cedar beds' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Cedar beds' })).toBeInTheDocument()
    expect(screen.getByText('Raised beds.')).toBeInTheDocument()
    expect(document.querySelector('time')).toHaveAttribute('dateTime', '2026-11-18T15:00:00Z')
    expect(screen.getByRole('img', { name: 'Cedar beds, photo 1 of 1' })).toBeInTheDocument()
  })

  it('renders text-only posts without a gallery', () => {
    render(<PostCard post={makePost({ images: [] })} />)
    expect(screen.queryByTestId('gallery')).not.toBeInTheDocument()
  })
})
