// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import {
  ConflictError,
  MAX_POST_IDS,
  NotFoundError,
  type ReactionCounts,
  type ReactionStore,
  ValidationError,
  myReactions,
  react,
} from './logic'

/** In-memory store with the same contract as the DynamoDB store. */
function memoryStore() {
  const posts = new Map<string, { status: string; counts: ReactionCounts }>()
  const reactions = new Map<string, string>()
  const key = (postId: string, visitorId: string) => `${postId}|${visitorId}`
  let conflictsToInject = 0

  const store: ReactionStore = {
    async getReaction(postId, visitorId) {
      return reactions.get(key(postId, visitorId)) ?? null
    },
    async getCounts(postId) {
      const post = posts.get(postId)
      return post && post.status === 'published' ? { ...post.counts } : null
    },
    async switchReaction(postId, visitorId, previous, next) {
      const post = posts.get(postId)
      if (!post || post.status !== 'published') throw new NotFoundError()
      if (conflictsToInject > 0) {
        conflictsToInject--
        throw new ConflictError()
      }
      if ((reactions.get(key(postId, visitorId)) ?? null) !== previous) throw new ConflictError()
      if (next) reactions.set(key(postId, visitorId), next)
      else reactions.delete(key(postId, visitorId))
      if (previous) post.counts[previous] = (post.counts[previous] ?? 0) - 1
      if (next) post.counts[next] = (post.counts[next] ?? 0) + 1
    },
    async getReactions(visitorId, postIds) {
      return postIds.flatMap((postId) => {
        const emote = reactions.get(key(postId, visitorId))
        return emote ? [{ postId, emote }] : []
      })
    },
  }

  return {
    store,
    posts,
    injectConflicts: (n: number) => {
      conflictsToInject = n
    },
  }
}

const emotes = new Set(['love', 'wow'])

describe('react', () => {
  let mem: ReturnType<typeof memoryStore>

  beforeEach(() => {
    mem = memoryStore()
    mem.posts.set('p1', { status: 'published', counts: { love: 2 } })
    mem.posts.set('draft', { status: 'draft', counts: {} })
  })

  it('adds, switches, and removes a reaction, returning fresh counts', async () => {
    expect(await react(mem.store, emotes, 'v1', 'p1', 'wow')).toEqual({
      postId: 'p1',
      emote: 'wow',
      reactionCounts: { love: 2, wow: 1 },
    })
    expect((await react(mem.store, emotes, 'v1', 'p1', 'love')).reactionCounts).toEqual({ love: 3, wow: 0 })
    expect((await react(mem.store, emotes, 'v1', 'p1', null)).reactionCounts).toEqual({ love: 2, wow: 0 })
  })

  it('treats undefined emote as removal', async () => {
    await react(mem.store, emotes, 'v1', 'p1', 'wow')
    expect((await react(mem.store, emotes, 'v1', 'p1', undefined)).emote).toBeNull()
  })

  it('is idempotent when the reaction is unchanged', async () => {
    await react(mem.store, emotes, 'v1', 'p1', 'wow')
    expect((await react(mem.store, emotes, 'v1', 'p1', 'wow')).reactionCounts).toEqual({ love: 2, wow: 1 })
  })

  it('keeps visitors separate', async () => {
    await react(mem.store, emotes, 'v1', 'p1', 'wow')
    expect((await react(mem.store, emotes, 'v2', 'p1', 'wow')).reactionCounts).toEqual({ love: 2, wow: 2 })
  })

  it('rejects emotes that are not configured', async () => {
    await expect(react(mem.store, emotes, 'v1', 'p1', 'hacked')).rejects.toBeInstanceOf(ValidationError)
  })

  it('rejects a missing postId', async () => {
    await expect(react(mem.store, emotes, 'v1', '', 'love')).rejects.toBeInstanceOf(ValidationError)
  })

  it('rejects reactions on missing or unpublished posts', async () => {
    await expect(react(mem.store, emotes, 'v1', 'nope', 'love')).rejects.toBeInstanceOf(NotFoundError)
    await expect(react(mem.store, emotes, 'v1', 'draft', 'love')).rejects.toBeInstanceOf(NotFoundError)
  })

  it('retries after a concurrent change', async () => {
    mem.injectConflicts(2)
    expect((await react(mem.store, emotes, 'v1', 'p1', 'wow')).reactionCounts).toEqual({ love: 2, wow: 1 })
  })

  it('gives up after repeated conflicts', async () => {
    mem.injectConflicts(3)
    await expect(react(mem.store, emotes, 'v1', 'p1', 'wow')).rejects.toBeInstanceOf(ConflictError)
  })
})

describe('myReactions', () => {
  it("returns only the visitor's reactions for the requested posts", async () => {
    const mem = memoryStore()
    mem.posts.set('p1', { status: 'published', counts: {} })
    mem.posts.set('p2', { status: 'published', counts: {} })
    await react(mem.store, emotes, 'v1', 'p1', 'love')
    await react(mem.store, emotes, 'v2', 'p2', 'wow')

    expect(await myReactions(mem.store, 'v1', ['p1', 'p2', 'p1', ''])).toEqual([{ postId: 'p1', emote: 'love' }])
  })

  it('returns nothing for an empty request and caps the batch size', async () => {
    const { store } = memoryStore()
    expect(await myReactions(store, 'v1', [])).toEqual([])
    const tooMany = Array.from({ length: MAX_POST_IDS + 1 }, (_, i) => `p${i}`)
    await expect(myReactions(store, 'v1', tooMany)).rejects.toBeInstanceOf(ValidationError)
  })
})
