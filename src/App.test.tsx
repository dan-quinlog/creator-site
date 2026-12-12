import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { samplePosts, sampleTags } from './data/samplePosts'
import type { PublicApi } from './feed/publicApi'
import { createFakePublicApi, manyPosts } from './test/fakePublicApi'
import { testTags } from './test/fixtures'

function LocationProbe() {
  const location = useLocation()
  return <span data-testid="location">{location.search}</span>
}

function renderApp(api: PublicApi, url = '/') {
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route
          path="*"
          element={
            <>
              <App api={api} />
              <LocationProbe />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  )
  return userEvent.setup()
}

const feed = () => within(screen.getByRole('main'))
const titles = () => feed().queryAllByRole('heading', { level: 3 }).map((h) => h.textContent)

describe('App', () => {
  it('renders the banner, both sidebars, and the live feed', async () => {
    renderApp(createFakePublicApi(samplePosts, sampleTags))
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'About the business' })).toBeInTheDocument()
    // jsdom doesn't apply media queries, so it renders the narrow layout:
    // the right column is hidden and the floating contact button is shown.
    expect(screen.getByRole('complementary', { name: 'Contact', hidden: true })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Contact us' })).toBeVisible()

    expect(screen.getByRole('status')).toHaveTextContent('Loading projects…')
    expect(await feed().findByRole('heading', { name: 'Backyard meadow restoration' })).toBeInTheDocument()
    expect(titles()).toHaveLength(5)
    expect(feed().getByText("You're all caught up.")).toBeInTheDocument()
  })

  it('opens the contact form from the Contact us button and sends it', async () => {
    const api = createFakePublicApi(samplePosts, sampleTags)
    const user = renderApp(api)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Contact us' }))
    const form = within(screen.getByRole('dialog', { name: 'Start your project' }))
    await user.type(form.getByLabelText('Name'), 'Billy')
    await user.type(form.getByLabelText('Email'), 'billy@example.com')
    await user.type(form.getByLabelText('What can we help with?'), 'A new gate')
    await user.click(form.getByRole('button', { name: 'Send message' }))

    expect(api.submitContact).toHaveBeenCalledWith({
      name: 'Billy',
      email: 'billy@example.com',
      message: 'A new gate',
      website: '',
    })
    expect(await form.findByRole('heading', { name: 'Thanks, Billy!' })).toBeInTheDocument()
  })

  it('shows placeholders for unconfigured branding images', () => {
    renderApp(createFakePublicApi([], []))
    expect(screen.getByRole('img', { name: 'Banner image placeholder' })).toBeInTheDocument()
  })

  it('shows the empty state only once loading finishes', async () => {
    renderApp(createFakePublicApi([], []))
    expect(screen.queryByText(/no projects posted yet/i)).not.toBeInTheDocument()
    expect(await screen.findByText(/no projects posted yet/i)).toBeInTheDocument()
  })

  // Renders and pages through 23 posts with real user events; it can pass 5 s when the full suite
  // runs in parallel, so it gets more time than the default.
  it('pages through the feed with Load more, newest first, until the end', async () => {
    const api = createFakePublicApi(manyPosts(23), testTags)
    const user = renderApp(api)
    await feed().findByRole('heading', { name: 'Project 1' })
    expect(titles()).toHaveLength(10)

    await user.click(feed().getByRole('button', { name: 'Load more projects' }))
    await feed().findByRole('heading', { name: 'Project 20' })
    await user.click(feed().getByRole('button', { name: 'Load more projects' }))
    await feed().findByRole('heading', { name: 'Project 23' })

    expect(titles()).toEqual(Array.from({ length: 23 }, (_, i) => `Project ${i + 1}`))
    expect(feed().getByText("You're all caught up.")).toBeInTheDocument()
    expect(api.fetchFeed).toHaveBeenLastCalledWith({ tagId: null, nextToken: '20', limit: 10 })
  }, 15_000)

  it('filters by tag through the URL, newest first, and goes back to all', async () => {
    const api = createFakePublicApi(manyPosts(12), testTags)
    const user = renderApp(api)
    await feed().findByRole('heading', { name: 'Project 1' })

    await user.selectOptions(await screen.findByRole('combobox', { name: 'Show' }), 'Welding')
    expect(screen.getByTestId('location')).toHaveTextContent('?tag=t-weld')
    await waitFor(() => expect(titles()).toEqual(['Project 1', 'Project 4', 'Project 7', 'Project 10']))
    expect(api.fetchFeed).toHaveBeenLastCalledWith({ tagId: 't-weld', nextToken: null, limit: 10 })
    expect(screen.getByRole('main', { name: 'Projects tagged Welding' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Show all' }))
    expect(screen.getByTestId('location')).toBeEmptyDOMElement()
    await waitFor(() => expect(titles()).toHaveLength(10))
  })

  it('filters from a tag chip on a post', async () => {
    const user = renderApp(createFakePublicApi(manyPosts(6), testTags))
    const first = within(await feed().findByRole('article', { name: 'Project 1' }))
    await user.click(await first.findByRole('button', { name: 'Welding' }))
    expect(screen.getByTestId('location')).toHaveTextContent('?tag=t-weld')
    await waitFor(() => expect(titles()).toEqual(['Project 1', 'Project 4']))
  })

  it('opens a shared tag link directly', async () => {
    const api = createFakePublicApi(manyPosts(6), testTags)
    renderApp(api, '/?tag=t-weld')
    await waitFor(() => expect(titles()).toEqual(['Project 1', 'Project 4']))
    expect(api.fetchFeed).toHaveBeenCalledWith({ tagId: 't-weld', nextToken: null, limit: 10 })
  })

  it('falls back to all projects when a shared tag no longer exists', async () => {
    renderApp(createFakePublicApi(manyPosts(3), testTags), '/?tag=deleted')
    await waitFor(() => expect(screen.getByTestId('location')).toBeEmptyDOMElement())
    await waitFor(() => expect(titles()).toHaveLength(3))
  })

  it("shows the visitor's earlier reactions", async () => {
    renderApp(createFakePublicApi(manyPosts(3), [], { p2: 'wow' }))
    const second = within(await feed().findByRole('article', { name: 'Project 2' }))
    await waitFor(() => expect(second.getByRole('button', { expanded: false })).toHaveClass('is-active'))
  })

  it('reacts instantly and keeps the server counts', async () => {
    const api = createFakePublicApi(samplePosts, sampleTags)
    const user = renderApp(api)
    const post = within(await feed().findByRole('article', { name: 'Backyard meadow restoration' }))
    const counter = post.getByRole('button', { name: /reactions:/ })

    await user.hover(counter)
    await user.click(post.getByRole('button', { name: 'Wow' }))
    expect(counter).toHaveAccessibleName('21 reactions: Love it 12, Inspired 5, Wow 4. Your reaction: Wow.')
    expect(api.react).toHaveBeenCalledWith('p1', 'wow')

    await user.hover(counter)
    await user.click(post.getByRole('button', { name: 'Wow', pressed: true }))
    await waitFor(() => expect(counter).toHaveAccessibleName('20 reactions: Love it 12, Inspired 5, Wow 3.'))
    expect(api.react).toHaveBeenLastCalledWith('p1', null)
  })

  it('rolls back a reaction that fails to save and says so', async () => {
    const api = createFakePublicApi(samplePosts, sampleTags)
    api.react.mockRejectedValueOnce(new Error('Network error'))
    const user = renderApp(api)
    const post = within(await feed().findByRole('article', { name: 'Backyard meadow restoration' }))
    const counter = post.getByRole('button', { name: /reactions:/ })

    await user.hover(counter)
    await user.click(post.getByRole('button', { name: 'Love it' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Your reaction couldn't be saved")
    expect(counter).toHaveAccessibleName('20 reactions: Love it 12, Inspired 5, Wow 3.')
    expect(counter).not.toHaveClass('is-active')
  })

  it('offers a retry when the feed fails to load', async () => {
    const api = createFakePublicApi(samplePosts, sampleTags)
    api.fetchFeed.mockRejectedValueOnce(new Error('Network error'))
    const user = renderApp(api)
    expect(await screen.findByRole('alert')).toHaveTextContent("Projects couldn't be loaded.")

    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await feed().findByRole('heading', { name: 'Backyard meadow restoration' })).toBeInTheDocument()
  })

  it('still shows posts if tags fail to load', async () => {
    const api = createFakePublicApi(samplePosts, sampleTags)
    api.listTags.mockRejectedValueOnce(new Error('Network error'))
    renderApp(api)
    expect(await feed().findByRole('heading', { name: 'Backyard meadow restoration' })).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Show' })).not.toBeInTheDocument()
    expect(vi.isMockFunction(api.listTags)).toBe(true)
  })
})
