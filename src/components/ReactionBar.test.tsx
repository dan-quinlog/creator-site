import { render, screen, waitFor } from '@testing-library/react'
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
  const counter = screen.getByRole('button', { expanded: false })
  return { onReact, counter, user: userEvent.setup() }
}

const tray = () => screen.queryByRole('group', { name: 'Reactions for Stone path' })

describe('ReactionBar', () => {
  it('invites the first reaction when there are none', () => {
    const { counter } = setup()
    expect(counter).toHaveTextContent('Be the first to react')
    expect(counter).toHaveAccessibleName('No reactions yet. React to Stone path')
  })

  it('summarizes the total and breakdown on the counter', () => {
    const { counter } = setup({ counts: { love: 2, wow: 1 } })
    expect(counter).toHaveAccessibleName('3 reactions: Love it 2, Wow 1.')
  })

  it("marks the counter with the visitor's own reaction", () => {
    const { counter } = setup({ counts: { love: 5, wow: 1 }, myReaction: 'wow' })
    expect(counter).toHaveClass('is-active')
    expect(counter).toHaveAccessibleName('6 reactions: Love it 5, Wow 1. Your reaction: Wow.')
  })

  it('expands on hover without moving focus, and collapses after the pointer leaves', async () => {
    const { counter, user } = setup()
    await user.hover(counter)
    expect(tray()).toBeInTheDocument()
    expect(counter).toHaveAttribute('aria-expanded', 'true')
    expect(document.activeElement).toBe(document.body)

    await user.unhover(counter)
    await waitFor(() => expect(tray()).not.toBeInTheDocument())
  })

  it('stays open while the pointer moves from the counter into the tray', async () => {
    const { counter, onReact, user } = setup()
    await user.hover(counter)
    await user.hover(screen.getByRole('button', { name: 'Wow' }))
    await user.click(screen.getByRole('button', { name: 'Wow' }))
    expect(onReact).toHaveBeenCalledWith('wow')
    expect(tray()).not.toBeInTheDocument()
  })

  it('opens on tap or keyboard and focuses the first emote', async () => {
    const { counter, onReact, user } = setup()
    counter.focus()
    await user.keyboard('{Enter}')
    expect(tray()).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Love it' })).toHaveFocus()

    await user.keyboard('{Tab}{Enter}')
    expect(onReact).toHaveBeenCalledWith('wow')
    expect(tray()).not.toBeInTheDocument()
    expect(counter).toHaveFocus()
  })

  it('focuses the current reaction and removes it when chosen again', async () => {
    const { counter, onReact, user } = setup({ myReaction: 'wow', counts: { wow: 1 } })
    counter.focus()
    await user.keyboard('{Enter}')
    const selected = screen.getByRole('button', { name: 'Wow', pressed: true })
    expect(selected).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onReact).toHaveBeenCalledWith(null)
  })

  it('closes on Escape and on outside click', async () => {
    const { counter, user } = setup()
    counter.focus()
    await user.keyboard('{Enter}')
    await user.keyboard('{Escape}')
    expect(tray()).not.toBeInTheDocument()
    expect(counter).toHaveFocus()

    await user.keyboard('{Enter}')
    await user.pointer({ keys: '[MouseLeft]', target: document.body })
    expect(tray()).not.toBeInTheDocument()
  })

  it('uses custom emote artwork when an image is configured', async () => {
    const { counter, user } = setup()
    await user.hover(counter)
    const fern = screen.getByRole('button', { name: 'Fern' })
    expect(fern.querySelector('img')).toHaveAttribute('src', '/emotes/fern.svg')
  })
})
