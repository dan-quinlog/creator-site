import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Post } from '../types/post'
import { makePost, testEmotes, testTags } from '../test/fixtures'
import { Feed } from './Feed'

function renderFeed(posts: Post[], extra: { selectedTagId?: string | null; myReactions?: Record<string, string> } = {}) {
  render(
    <Feed
      posts={posts}
      tags={testTags}
      selectedTagId={extra.selectedTagId ?? null}
      onSelectTag={() => {}}
      emotes={testEmotes}
      myReactions={extra.myReactions ?? {}}
      onReact={() => {}}
    />,
  )
}

describe('Feed', () => {
  it('renders posts in the order given', () => {
    renderFeed([makePost({ id: 'a', title: 'First' }), makePost({ id: 'b', title: 'Second' })])
    const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(headings).toEqual(['First', 'Second'])
  })

  it('shows the tag selector above the posts', () => {
    renderFeed([makePost()])
    expect(screen.getByRole('combobox', { name: 'Show' })).toBeInTheDocument()
  })

  it('resolves tag chips and drops deleted tags', () => {
    renderFeed([makePost({ tagIds: ['t-weld', 'deleted-tag'] })])
    const chips = screen.getByRole('list', { name: 'Tags' })
    expect(chips.querySelectorAll('li')).toHaveLength(1)
    expect(chips).toHaveTextContent('Welding')
  })

  it("shows the visitor's reaction on each post", () => {
    renderFeed([makePost({ id: 'a' }), makePost({ id: 'b', reactionCounts: { wow: 1 } })], {
      myReactions: { b: 'wow' },
    })
    const [a, b] = screen.getAllByRole('button', { expanded: false })
    expect(a).not.toHaveClass('is-active')
    expect(b).toHaveClass('is-active')
  })

  it('shows an empty state when there are no posts', () => {
    renderFeed([])
    expect(screen.getByText(/no projects posted yet/i)).toBeInTheDocument()
  })

  it('names the tag in the empty state and heading when filtered', () => {
    renderFeed([], { selectedTagId: 't-billy' })
    expect(screen.getByText("No projects tagged Billy's Corner yet.")).toBeInTheDocument()
    expect(screen.getByRole('main', { name: "Projects tagged Billy's Corner" })).toBeInTheDocument()
  })
})
