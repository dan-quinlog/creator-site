import { vi } from 'vitest'
import type { PublicApi } from '../feed/publicApi'
import { applyReaction, type ReactionCounts } from '../lib/reactions'
import type { Post, Tag } from '../types/post'

/**
 * In-memory PublicApi with real paging (numeric tokens), tag filtering, and one visitor's
 * reactions. Every method is a vi.fn, so tests can assert calls or override behavior.
 */
export function createFakePublicApi(posts: Post[], tags: Tag[], initialReactions: Record<string, string> = {}) {
  const counts = new Map<string, ReactionCounts>(posts.map((p) => [p.id, { ...p.reactionCounts }]))
  const mine = new Map<string, string>(Object.entries(initialReactions))

  const api = {
    fetchFeed: vi.fn<PublicApi['fetchFeed']>(async ({ tagId, nextToken, limit }) => {
      const list = tagId ? posts.filter((p) => p.tagIds.includes(tagId)) : posts
      const start = nextToken ? Number(nextToken) : 0
      const items = list.slice(start, start + limit).map((p) => ({ ...p, reactionCounts: { ...counts.get(p.id) } }))
      return { items, nextToken: start + limit < list.length ? String(start + limit) : null }
    }),
    listTags: vi.fn<PublicApi['listTags']>(async () => tags),
    react: vi.fn<PublicApi['react']>(async (postId, emote) => {
      const previous = mine.get(postId) ?? null
      counts.set(postId, applyReaction(counts.get(postId) ?? {}, previous, emote))
      if (emote) mine.set(postId, emote)
      else mine.delete(postId)
      return { ...counts.get(postId) }
    }),
    myReactions: vi.fn<PublicApi['myReactions']>(async (ids) =>
      Object.fromEntries(ids.filter((id) => mine.has(id)).map((id) => [id, mine.get(id)!])),
    ),
    submitContact: vi.fn<PublicApi['submitContact']>(async () => {}),
  } satisfies PublicApi

  return api
}

/** n posts, newest first, every third tagged "t-weld". */
export function manyPosts(n: number): Post[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i + 1}`,
    title: `Project ${i + 1}`,
    body: `About project ${i + 1}`,
    images: [],
    publishedAt: new Date(Date.UTC(2026, 10, 30) - i * 86_400_000).toISOString(),
    tagIds: i % 3 === 0 ? ['t-weld'] : [],
    reactionCounts: {},
  }))
}
