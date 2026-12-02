import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { testTags } from '../test/fixtures'
import type { AdminPost } from './api'
import { type EditorApi, PostEditor } from './PostEditor'

const existing: AdminPost = {
  id: 'p1',
  title: 'Gate',
  body: 'Welded gate',
  status: 'published',
  publishedAt: new Date(2026, 9, 5, 9, 30).toISOString(),
  tagIds: ['t-weld'],
  images: ['posts/one.webp', 'posts/two.webp'],
  reactionCounts: {},
}

function setup(props: { post?: AdminPost; api?: Partial<EditorApi>; prepareImage?: (f: File) => Promise<never> } = {}) {
  let uploads = 0
  const api: EditorApi = {
    createPost: vi.fn(async (input) => ({ ...input, id: 'new', reactionCounts: {} })),
    updatePost: vi.fn(async (id, input) => ({ ...input, id, reactionCounts: {} })),
    createTag: vi.fn(async (name) => ({ id: 't-new', name })),
    uploadImage: vi.fn(async (_blob, ext) => `posts/upload-${++uploads}.${ext}`),
    deleteImages: vi.fn(async () => {}),
    imageUrl: vi.fn(async (key) => `https://cdn.test/${key}`),
    ...props.api,
  }
  const handlers = { onTagCreated: vi.fn(), onSaved: vi.fn(), onCancel: vi.fn() }
  const prepareImage =
    props.prepareImage ??
    vi.fn(async (file: File) => ({ blob: new Blob([file.name], { type: 'image/webp' }), extension: 'webp' as const }))
  render(<PostEditor api={api} tags={testTags} post={props.post} prepareImage={prepareImage} {...handlers} />)
  return { api, ...handlers, user: userEvent.setup() }
}

const photo = (name: string) => new File(['x'], name, { type: 'image/jpeg' })
const photoItems = () => within(screen.getByRole('list', { name: 'Photos' })).queryAllByRole('listitem')

describe('PostEditor', () => {
  it('creates a draft with tags and resized photos', async () => {
    const { api, onSaved, user } = setup()
    await user.type(screen.getByLabelText('Title'), '  A-frame lift  ')
    await user.type(screen.getByLabelText('Description'), 'Automated hoist')
    await user.click(screen.getByRole('checkbox', { name: 'Welding' }))
    await user.click(screen.getByRole('checkbox', { name: 'A-Frame Automation' }))
    await user.upload(screen.getByLabelText('Add photos'), [photo('a.jpg'), photo('b.jpg')])
    await waitFor(() => expect(screen.queryByText('Uploading…')).not.toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: 'Save draft' }))

    expect(api.uploadImage).toHaveBeenCalledTimes(2)
    expect(api.createPost).toHaveBeenCalledWith({
      title: 'A-frame lift',
      body: 'Automated hoist',
      status: 'draft',
      publishedAt: expect.any(String),
      tagIds: ['t-weld', 't-aframe'],
      images: ['posts/upload-1.webp', 'posts/upload-2.webp'],
    })
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 'new' }))
  })

  it('publishes a new post', async () => {
    const { api, user } = setup()
    await user.type(screen.getByLabelText('Title'), 'Deck')
    await user.type(screen.getByLabelText('Description'), 'Cedar deck')
    await user.click(screen.getByRole('button', { name: 'Publish' }))
    expect(api.createPost).toHaveBeenCalledWith(expect.objectContaining({ status: 'published', images: [] }))
  })

  it('requires a title and description', async () => {
    const { api, user } = setup()
    await user.click(screen.getByRole('button', { name: 'Publish' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Add a title.')
    await user.type(screen.getByLabelText('Title'), 'Deck')
    await user.click(screen.getByRole('button', { name: 'Publish' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Add a description.')
    expect(api.createPost).not.toHaveBeenCalled()
  })

  it('caps photos at 4 and hides the picker when full', async () => {
    const { user } = setup()
    await user.upload(screen.getByLabelText('Add photos'), ['1', '2', '3', '4', '5'].map((n) => photo(`${n}.jpg`)))
    expect(photoItems()).toHaveLength(4)
    expect(screen.getByRole('alert')).toHaveTextContent('up to 4 photos; 1 not added')
    await waitFor(() => expect(screen.queryByText('Uploading…')).not.toBeInTheDocument())
    expect(screen.queryByRole('button', { name: 'Add photos' })).not.toBeInTheDocument()
  })

  it('shows a photo error and leaves it out of the post', async () => {
    const { api, user } = setup({
      prepareImage: async () => {
        throw new Error("bad.heic couldn't be read.")
      },
    })
    await user.type(screen.getByLabelText('Title'), 'Deck')
    await user.type(screen.getByLabelText('Description'), 'Cedar deck')
    await user.upload(screen.getByLabelText('Add photos'), photo('bad.heic'))
    expect(await screen.findByText("bad.heic couldn't be read.")).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Publish' }))
    expect(api.createPost).toHaveBeenCalledWith(expect.objectContaining({ images: [] }))
  })

  it('edits a published post, keeping its date, and deletes removed photos only after saving', async () => {
    const { api, onSaved, user } = setup({ post: existing })
    expect(screen.getByLabelText('Title')).toHaveValue('Gate')
    expect(screen.getByRole('checkbox', { name: 'Welding' })).toBeChecked()
    await waitFor(() => expect(screen.getByRole('img', { name: 'Photo 1' })).toHaveAttribute('src', 'https://cdn.test/posts/one.webp'))

    await user.click(screen.getByRole('button', { name: 'Move photo 2 earlier' }))
    await user.click(screen.getByRole('button', { name: 'Remove photo 2' }))
    expect(api.deleteImages).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(api.updatePost).toHaveBeenCalledWith('p1', {
      title: 'Gate',
      body: 'Welded gate',
      status: 'published',
      publishedAt: existing.publishedAt,
      tagIds: ['t-weld'],
      images: ['posts/two.webp'],
    })
    expect(api.deleteImages).toHaveBeenCalledWith(['posts/one.webp'])
    expect(onSaved).toHaveBeenCalled()
  })

  it('can unpublish a post', async () => {
    const { api, user } = setup({ post: existing })
    await user.click(screen.getByRole('button', { name: 'Unpublish (move to drafts)' }))
    expect(api.updatePost).toHaveBeenCalledWith('p1', expect.objectContaining({ status: 'draft' }))
  })

  it('cleans up photos uploaded during a cancelled edit, but not existing ones', async () => {
    const { api, onCancel, user } = setup({ post: existing })
    await user.upload(screen.getByLabelText('Add photos'), photo('c.jpg'))
    await waitFor(() => expect(screen.queryByText('Uploading…')).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(api.deleteImages).toHaveBeenCalledWith(['posts/upload-1.webp'])
    expect(onCancel).toHaveBeenCalled()
  })

  it('creates a tag inline and selects it', async () => {
    const { api, onTagCreated, user } = setup()
    await user.type(screen.getByLabelText('New tag'), "Billy's Corner")
    await user.click(screen.getByRole('button', { name: 'Add and select' }))
    expect(screen.getByRole('alert')).toHaveTextContent('already a tag')

    await user.clear(screen.getByLabelText('New tag'))
    await user.type(screen.getByLabelText('New tag'), 'Fencing{Enter}')
    expect(api.createTag).toHaveBeenCalledWith('Fencing')
    expect(onTagCreated).toHaveBeenCalledWith({ id: 't-new', name: 'Fencing' })
  })

  it('surfaces save errors and lets the owner retry', async () => {
    const updatePost = vi
      .fn()
      .mockRejectedValueOnce(new Error('Saving the post failed: Network error'))
      .mockImplementation(async (id, input) => ({ ...input, id, reactionCounts: {} }))
    const { onSaved, user } = setup({ post: existing, api: { updatePost } })
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Network error')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(onSaved).toHaveBeenCalled()
  })
})
