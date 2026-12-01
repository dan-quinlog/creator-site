import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App', () => {
  it('renders the banner, both sidebars, and the feed', () => {
    render(<App />)
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'About the business' })).toBeInTheDocument()
    // jsdom doesn't apply media queries, so it renders the narrow layout:
    // the right column is hidden and the floating contact button is shown.
    expect(screen.getByRole('complementary', { name: 'Contact', hidden: true })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Contact us' })).toBeVisible()
    expect(screen.getByRole('main', { name: 'Projects' })).toBeInTheDocument()
    expect(screen.getAllByRole('article').length).toBeGreaterThan(0)
  })

  it('updates counts when a visitor reacts, switches, and removes a reaction', async () => {
    const user = userEvent.setup()
    render(<App />)
    // First sample post starts with love 12, inspired 5, wow 3.
    const post = within(screen.getAllByRole('article')[0])
    const counter = post.getByRole('button', { name: /reactions:/ })
    expect(counter).toHaveAccessibleName('20 reactions: Love it 12, Inspired 5, Wow 3.')

    await user.hover(counter)
    await user.click(post.getByRole('button', { name: 'Wow' }))
    expect(counter).toHaveAccessibleName('21 reactions: Love it 12, Inspired 5, Wow 4. Your reaction: Wow.')

    await user.hover(counter)
    await user.click(post.getByRole('button', { name: 'Love it' }))
    expect(counter).toHaveAccessibleName('21 reactions: Love it 13, Inspired 5, Wow 3. Your reaction: Love it.')

    await user.hover(counter)
    await user.click(post.getByRole('button', { name: 'Love it', pressed: true }))
    expect(counter).toHaveAccessibleName('20 reactions: Love it 12, Inspired 5, Wow 3.')
  })

  it('filters by tag from the selector or a chip, newest first, and goes back to all', async () => {
    const user = userEvent.setup()
    render(<App />)
    const titles = () =>
      within(screen.getByRole('main'))
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent)
    const all = titles()
    expect(all).toHaveLength(5)

    await user.selectOptions(screen.getByRole('combobox', { name: 'Show' }), 'Stonework')
    expect(titles()).toEqual(['Creekside stone path', 'Hillside terrace and planting'])

    const firstPost = within(screen.getAllByRole('article')[0])
    await user.click(firstPost.getByRole('button', { name: 'Landscaping' }))
    expect(screen.getByRole('combobox', { name: 'Show' })).toHaveDisplayValue('Landscaping')
    expect(titles()).toEqual(['Backyard meadow restoration', 'Cedar garden beds', 'Creekside stone path'])

    await user.click(screen.getByRole('button', { name: 'Show all' }))
    expect(titles()).toEqual(all)
  })

  it('shows placeholders for unconfigured branding images', () => {
    render(<App />)
    expect(screen.getByRole('img', { name: 'Banner image placeholder' })).toBeInTheDocument()
  })
})
