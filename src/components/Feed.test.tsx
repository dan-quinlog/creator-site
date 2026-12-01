import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { makePost } from '../test/fixtures'
import { Feed } from './Feed'

describe('Feed', () => {
  it('renders posts in the order given', () => {
    render(<Feed posts={[makePost({ id: 'a', title: 'First' }), makePost({ id: 'b', title: 'Second' })]} />)
    const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(headings).toEqual(['First', 'Second'])
  })

  it('shows an empty state when there are no posts', () => {
    render(<Feed posts={[]} />)
    expect(screen.getByText(/no projects posted yet/i)).toBeInTheDocument()
  })
})
