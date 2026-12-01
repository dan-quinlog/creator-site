import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { makePost, testEmotes } from '../test/fixtures'
import { PostCard } from './PostCard'

describe('PostCard', () => {
  it('shows the title, date, body, and gallery', () => {
    render(
      <PostCard
        post={makePost({ title: 'Cedar beds', body: 'Raised beds.', images: ['/a.jpg'] })}
        emotes={testEmotes}
        myReaction={null}
        onReact={() => {}}
      />,
    )

    expect(screen.getByRole('article', { name: 'Cedar beds' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Cedar beds' })).toBeInTheDocument()
    expect(screen.getByText('Raised beds.')).toBeInTheDocument()
    expect(document.querySelector('time')).toHaveAttribute('dateTime', '2026-11-18T15:00:00Z')
    expect(screen.getByRole('img', { name: 'Cedar beds, photo 1 of 1' })).toBeInTheDocument()
  })

  it('renders text-only posts without a gallery', () => {
    render(<PostCard post={makePost({ images: [] })} emotes={testEmotes} myReaction={null} onReact={() => {}} />)
    expect(screen.queryByTestId('gallery')).not.toBeInTheDocument()
  })

  it('reports reactions with the post id', async () => {
    const onReact = vi.fn()
    render(<PostCard post={makePost({ id: 'p9' })} emotes={testEmotes} myReaction={null} onReact={onReact} />)
    await userEvent.click(screen.getByRole('button', { name: 'React' }))
    await userEvent.click(screen.getByRole('button', { name: 'Love it' }))
    expect(onReact).toHaveBeenCalledWith('p9', 'love')
  })

  it('hides the reaction bar when no emotes are configured', () => {
    render(<PostCard post={makePost()} emotes={[]} myReaction={null} onReact={() => {}} />)
    expect(screen.queryByRole('button', { name: 'React' })).not.toBeInTheDocument()
  })
})
