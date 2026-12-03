import { describe, expect, it, vi } from 'vitest'
import { type AdminPost, type OwnerBackend, createOwnerApi, isDuplicateTagName } from './api'

const post = (overrides: Partial<AdminPost> = {}): AdminPost => ({
  id: 'p1',
  title: 'Gate',
  body: 'Welded gate',
  status: 'published',
  publishedAt: '2026-11-01T12:00:00.000Z',
  tagIds: [],
  images: [],
  reactionCounts: {},
  ...overrides,
})

function fakeBackend(overrides: Partial<OwnerBackend> = {}) {
  const calls: string[] = []
  const log =
    (name: string) =>
    async (...args: unknown[]) => {
      calls.push(`${name}(${args.map((a) => JSON.stringify(a)).join(', ')})`)
      return undefined as never
    }
  const backend: OwnerBackend = {
    listPostsByStatus: vi.fn(async () => []),
    listPostsWithTag: vi.fn(async () => []),
    createPost: vi.fn(),
    updatePost: vi.fn(log('updatePost')),
    deletePostRecord: vi.fn(log('deletePostRecord')),
    listReactionVisitorIds: vi.fn(async () => []),
    deleteReaction: vi.fn(log('deleteReaction')),
    listTags: vi.fn(async () => []),
    createTag: vi.fn(async (name: string) => ({ id: 't', name })),
    renameTag: vi.fn(async (id: string, name: string) => ({ id, name })),
    deleteTagRecord: vi.fn(log('deleteTagRecord')),
    uploadImage: vi.fn(),
    deleteImages: vi.fn(log('deleteImages')),
    imageUrl: vi.fn(),
    listContactRequests: vi.fn(async () => []),
    setContactStatus: vi.fn(),
    deleteContactRequest: vi.fn(),
    getAlertSettings: vi.fn(async () => ({ emailAlertsEnabled: false, alertEmail: '' })),
    saveAlertSettings: vi.fn(),
    ...overrides,
  }
  return { backend, calls }
}

describe('createOwnerApi', () => {
  it('deletes a post, then its reactions and images', async () => {
    const { backend, calls } = fakeBackend({
      listReactionVisitorIds: vi.fn(async () => ['v1', 'v2']),
    })
    await createOwnerApi(backend).deletePost(post({ images: ['posts/a.webp', 'posts/b.webp'] }))

    expect(calls[0]).toBe('deletePostRecord("p1")')
    expect(calls).toContain('deleteReaction("p1", "v1")')
    expect(calls).toContain('deleteReaction("p1", "v2")')
    expect(calls).toContain('deleteImages(["posts/a.webp","posts/b.webp"])')
  })

  it('skips image deletion for text-only posts', async () => {
    const { backend } = fakeBackend()
    await createOwnerApi(backend).deletePost(post())
    expect(backend.deleteImages).not.toHaveBeenCalled()
  })

  it('strips a deleted tag from every post before deleting it', async () => {
    const { backend, calls } = fakeBackend({
      listPostsWithTag: vi.fn(async () => [
        post({ id: 'a', tagIds: ['weld', 'billy'] }),
        post({ id: 'b', tagIds: ['weld'] }),
      ]),
    })
    await createOwnerApi(backend).deleteTag('weld')

    expect(calls).toEqual([
      'updatePost("a", {"tagIds":["billy"]})',
      'updatePost("b", {"tagIds":[]})',
      'deleteTagRecord("weld")',
    ])
  })

  it('keeps the tag if stripping it from a post fails', async () => {
    const { backend } = fakeBackend({
      listPostsWithTag: vi.fn(async () => [post({ id: 'a', tagIds: ['weld'] })]),
      updatePost: vi.fn(async () => {
        throw new Error('network')
      }),
    })
    await expect(createOwnerApi(backend).deleteTag('weld')).rejects.toThrow('network')
    expect(backend.deleteTagRecord).not.toHaveBeenCalled()
  })

  it('trims tag names', async () => {
    const { backend } = fakeBackend()
    const api = createOwnerApi(backend)
    await api.createTag('  Welding ')
    await api.renameTag('t1', ' A-Frame ')
    expect(backend.createTag).toHaveBeenCalledWith('Welding')
    expect(backend.renameTag).toHaveBeenCalledWith('t1', 'A-Frame')
  })

  it('does nothing when asked to delete no images', async () => {
    const { backend } = fakeBackend()
    await createOwnerApi(backend).deleteImages([])
    expect(backend.deleteImages).not.toHaveBeenCalled()
  })
})

describe('isDuplicateTagName', () => {
  const tags = [
    { id: '1', name: 'Welding' },
    { id: '2', name: "Billy's Corner" },
  ]

  it('matches ignoring case and surrounding spaces', () => {
    expect(isDuplicateTagName(' welding ', tags)).toBe(true)
    expect(isDuplicateTagName('Weld', tags)).toBe(false)
  })

  it('ignores the tag being renamed', () => {
    expect(isDuplicateTagName('WELDING', tags, '1')).toBe(false)
  })
})
