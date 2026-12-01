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
        posts={[makePost({ id: 'a' }), makePost({ id: 'b', reactionCounts: { wow: 1 } })]}
        emotes={testEmotes}
        myReactions={{ b: 'wow' }}
        onReact={() => {}}
      />,
    )
    const [a, b] = screen.getAllByRole('button', { expanded: false })
    expect(a).not.toHaveClass('is-active')
    expect(b).toHaveClass('is-active')
  })

  it('shows an empty state when there are no posts', () => {
    render(<Feed posts={[]} emotes={testEmotes} myReactions={{}} onReact={() => {}} />)
    expect(screen.getByText(/no projects posted yet/i)).toBeInTheDocument()
  })
})
