import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { testTags } from '../test/fixtures'
import type { AdminPost, OwnerApi } from './api'
import { PostsPage } from './PostsPage'

const post = (overrides: Partial<AdminPost>): AdminPost => ({
  id: 'p',
  title: 'Post',
  body: 'Body',
  status: 'published',
  publishedAt: '2026-11-01T12:00:00.000Z',
  tagIds: [],
  images: [],
  reactionCounts: {},
  ...overrides,
})

function setup(overrides: Partial<OwnerApi> = {}) {
  const published = [
    post({ id: 'a', title: 'Gate', tagIds: ['t-weld'], images: ['posts/1.webp', 'posts/2.webp'] }),
    post({ id: 'b', title: 'Trailer', reactionCounts: { love: 3, wow: 1 } }),
  ]
  const drafts = [post({ id: 'd', title: 'Half-done shed', status: 'draft' })]
  const api: OwnerApi = {
    listPosts: vi.fn(async (status) => (status === 'published' ? published : drafts)),
    createPost: vi.fn(async (input) => ({ ...input, id: 'new', reactionCounts: {} })),
    updatePost: vi.fn(async (id, input) => ({ ...input, id, reactionCounts: {} })),
    deletePost: vi.fn(async () => {}),
    listTags: vi.fn(async () => testTags),
    createTag: vi.fn(),
    renameTag: vi.fn(),
    deleteTag: vi.fn(),
    uploadImage: vi.fn(),
    deleteImages: vi.fn(async () => {}),
    imageUrl: vi.fn(async (key) => `https://cdn.test/${key}`),
    listContactRequests: vi.fn(async () => []),
    setContactStatus: vi.fn(),
    deleteContactRequest: vi.fn(),
    getAlertSettings: vi.fn(async () => ({ emailAlertsEnabled: false, alertEmail: '' })),
    saveAlertSettings: vi.fn(),
    ...overrides,
  }
  render(<PostsPage api={api} tags={testTags} onTagCreated={() => {}} prepareImage={vi.fn()} />)
  return { api, user: userEvent.setup() }
}

const titles = (listName: string) =>
  within(screen.getByRole('list', { name: listName }))
    .getAllByRole('listitem')
    .map((li) => li.querySelector('.admin-row__title')?.textContent)

describe('PostsPage', () => {
  it('lists published posts with date, photo count, and tags', async () => {
    setup()
    expect(await screen.findByRole('list', { name: 'Published posts' })).toBeInTheDocument()
    expect(titles('Published posts')).toEqual(['Gate', 'Trailer'])
    const gate = screen.getAllByRole('listitem')[0]
    expect(gate).toHaveTextContent('2 photos')
    expect(gate).toHaveTextContent('Welding')
  })

  it('shows reaction totals for each post', async () => {
    setup()
    const items = within(await screen.findByRole('list', { name: 'Published posts' })).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('No reactions yet')
    expect(items[1]).toHaveTextContent('4 reactions')
    expect(items[1]).toHaveTextContent('(Love it 3, Wow 1)')
  })

  it('switches to drafts', async () => {
    const { api, user } = setup()
    await screen.findByRole('list', { name: 'Published posts' })
    await user.click(screen.getByRole('button', { name: 'Drafts' }))
    expect(await screen.findByRole('list', { name: 'Drafts' })).toBeInTheDocument()
    expect(titles('Drafts')).toEqual(['Half-done shed'])
    expect(api.listPosts).toHaveBeenLastCalledWith('draft')
  })

  it('confirms before deleting a post', async () => {
    const { api, user } = setup()
    await screen.findByRole('list', { name: 'Published posts' })
    await user.click(screen.getByRole('button', { name: 'Delete Gate' }))
    expect(screen.getByRole('group', { name: 'Confirm deleting Gate' })).toHaveTextContent('photos and reactions')
    await user.click(screen.getByRole('button', { name: 'Delete post' }))

    expect(api.deletePost).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }))
    expect(screen.getByRole('status')).toHaveTextContent('Deleted "Gate".')
    expect(titles('Published posts')).toEqual(['Trailer'])
  })

  it('opens the editor for a new post and returns to the list after publishing', async () => {
    const { user } = setup()
    await screen.findByRole('list', { name: 'Published posts' })
    await user.click(screen.getByRole('button', { name: 'New post' }))
    expect(screen.getByRole('heading', { name: 'New post' })).toBeInTheDocument()

    await user.type(screen.getByLabelText('Title'), 'Fence')
    await user.type(screen.getByLabelText('Description'), 'Cedar fence')
    await user.click(screen.getByRole('button', { name: 'Publish' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Published "Fence".')
    expect(screen.getByRole('list', { name: 'Published posts' })).toBeInTheDocument()
  })

  it('opens the editor with the chosen post', async () => {
    const { user } = setup()
    await screen.findByRole('list', { name: 'Published posts' })
    await user.click(screen.getByRole('button', { name: 'Edit Gate' }))
    expect(screen.getByRole('heading', { name: 'Edit post' })).toBeInTheDocument()
    expect(screen.getByLabelText('Title')).toHaveValue('Gate')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Posts' })).toBeInTheDocument())
  })

  it('shows load errors', async () => {
    setup({
      listPosts: vi.fn(async () => {
        throw new Error('Loading posts failed: Network error')
      }),
    })
    expect(await screen.findByRole('alert')).toHaveTextContent('Network error')
  })
})
