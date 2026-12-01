import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { testEmotes } from '../test/fixtures'
import { ReactionBar } from './ReactionBar'

function setup(props: Partial<Parameters<typeof ReactionBar>[0]> = {}) {
  const onReact = vi.fn()
  render(
    <ReactionBar
      emotes={testEmotes}
      counts={{}}
      myReaction={null}
      onReact={onReact}
      postTitle="Stone path"
      {...props}
    />,
  )
  return { onReact, user: userEvent.setup() }
}

describe('ReactionBar', () => {
  it('invites the first reaction when there are none', () => {
    setup()
    expect(screen.getByText('Be the first to react')).toBeInTheDocument()
  })

  it('summarizes the total and breakdown', () => {
    setup({ counts: { love: 2, wow: 1 } })
    expect(screen.getByText('3 reactions: Love it 2, Wow 1')).toBeInTheDocument()
  })

  it('opens the tray and reacts with the chosen emote', async () => {
    const { onReact, user } = setup()
    const trigger = screen.getByRole('button', { name: 'React' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')

    await user.click(trigger)
    expect(screen.getByRole('group', { name: 'Reactions for Stone path' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Love it' })).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Wow' }))
    expect(onReact).toHaveBeenCalledWith('wow')
    expect(screen.queryByRole('group')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('shows the current reaction and removes it when chosen again', async () => {
    const { onReact, user } = setup({ myReaction: 'wow', counts: { wow: 1 } })
    await user.click(screen.getByRole('button', { name: 'Wow' }))

    const selected = screen.getByRole('button', { name: 'Wow', pressed: true })
    expect(selected).toHaveFocus()
    await user.click(selected)
    expect(onReact).toHaveBeenCalledWith(null)
  })

  it('closes on Escape and on outside click', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'React' }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('group')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'React' }))
    await user.click(document.body)
    expect(screen.queryByRole('group')).not.toBeInTheDocument()
  })

  it('uses custom emote artwork when an image is configured', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'React' }))
    const fern = screen.getByRole('button', { name: 'Fern' })
    expect(fern.querySelector('img')).toHaveAttribute('src', '/emotes/fern.svg')
  })
})
