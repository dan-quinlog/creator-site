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
    expect(post.getByText(/^20 reactions/)).toBeInTheDocument()

    await user.click(post.getByRole('button', { name: 'React' }))
    await user.click(post.getByRole('button', { name: 'Wow' }))
    expect(post.getByText('21 reactions: Love it 12, Inspired 5, Wow 4')).toBeInTheDocument()

    await user.click(post.getByRole('button', { name: 'Wow' }))
    await user.click(post.getByRole('button', { name: 'Love it' }))
    expect(post.getByText('21 reactions: Love it 13, Inspired 5, Wow 3')).toBeInTheDocument()

    await user.click(post.getByRole('button', { name: 'Love it' }))
    await user.click(post.getByRole('button', { name: 'Love it', pressed: true }))
    expect(post.getByText('20 reactions: Love it 12, Inspired 5, Wow 3')).toBeInTheDocument()
  })

  it('shows placeholders for unconfigured branding images', () => {
    render(<App />)
    expect(screen.getByRole('img', { name: 'Banner image placeholder' })).toBeInTheDocument()
  })
})
