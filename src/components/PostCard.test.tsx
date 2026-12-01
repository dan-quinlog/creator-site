import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Post, Tag } from '../types/post'
import { makePost, testEmotes, testTags } from '../test/fixtures'
import { PostCard } from './PostCard'

function renderCard(post: Post, overrides: { tags?: Tag[]; selectedTagId?: string | null } = {}) {
  const onReact = vi.fn()
  const onSelectTag = vi.fn()
  render(
    <PostCard
      post={post}
      tags={overrides.tags ?? []}
      selectedTagId={overrides.selectedTagId ?? null}
      onSelectTag={onSelectTag}
      emotes={testEmotes}
      myReaction={null}
      onReact={onReact}
    />,
  )
  return { onReact, onSelectTag }
}

describe('PostCard', () => {
  it('shows the title, date, body, and gallery', () => {
    renderCard(makePost({ title: 'Cedar beds', body: 'Raised beds.', images: ['/a.jpg'] }))

    expect(screen.getByRole('article', { name: 'Cedar beds' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Cedar beds' })).toBeInTheDocument()
    expect(screen.getByText('Raised beds.')).toBeInTheDocument()
    expect(document.querySelector('time')).toHaveAttribute('dateTime', '2026-11-18T15:00:00Z')
    expect(screen.getByRole('img', { name: 'Cedar beds, photo 1 of 1' })).toBeInTheDocument()
  })

  it('renders text-only posts without a gallery', () => {
    renderCard(makePost({ images: [] }))
    expect(screen.queryByTestId('gallery')).not.toBeInTheDocument()
  })

  it('shows tag chips that filter the feed', async () => {
    const { onSelectTag } = renderCard(makePost(), { tags: testTags.slice(0, 2), selectedTagId: 't-aframe' })
    const chips = screen.getByRole('list', { name: 'Tags' })
    expect(chips).toHaveTextContent('Welding')
    expect(screen.getByRole('button', { name: 'A-Frame Automation' })).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(screen.getByRole('button', { name: 'Welding' }))
    expect(onSelectTag).toHaveBeenCalledWith('t-weld')
  })

  it('omits the tag list when the post has no tags', () => {
    renderCard(makePost())
    expect(screen.queryByRole('list', { name: 'Tags' })).not.toBeInTheDocument()
  })

  it('reports reactions with the post id', async () => {
    const { onReact } = renderCard(makePost({ id: 'p9' }))
    await userEvent.hover(screen.getByRole('button', { name: /react to stone path/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Love it' }))
    expect(onReact).toHaveBeenCalledWith('p9', 'love')
  })

  it('hides the reaction bar when no emotes are configured', () => {
    render(
      <PostCard
        post={makePost()}
        tags={[]}
        selectedTagId={null}
        onSelectTag={() => {}}
        emotes={[]}
        myReaction={null}
        onReact={() => {}}
      />,
    )
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
