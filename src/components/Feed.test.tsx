import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { makePost, testEmotes } from '../test/fixtures'
import { Feed } from './Feed'

describe('Feed', () => {
  it('renders posts in the order given', () => {
    render(
      <Feed
        posts={[makePost({ id: 'a', title: 'First' }), makePost({ id: 'b', title: 'Second' })]}
        emotes={testEmotes}
        myReactions={{}}
        onReact={() => {}}
      />,
    )
    const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(headings).toEqual(['First', 'Second'])
  })

  it("shows the visitor's reaction on each post", () => {
    render(
      <Feed
        posts={[makePost({ id: 'a' }), makePost({ id: 'b' })]}
        emotes={testEmotes}
        myReactions={{ b: 'wow' }}
        onReact={() => {}}
      />,
    )
    expect(screen.getAllByRole('button', { name: 'React' })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Wow' })).toBeInTheDocument()
  })

  it('shows an empty state when there are no posts', () => {
    render(<Feed posts={[]} emotes={testEmotes} myReactions={{}} onReact={() => {}} />)
    expect(screen.getByText(/no projects posted yet/i)).toBeInTheDocument()
  })
})
