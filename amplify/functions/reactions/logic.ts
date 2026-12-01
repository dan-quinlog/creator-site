export type ReactionCounts = Record<string, number>

export class NotFoundError extends Error {
  constructor(message = 'Post not found') {
    super(message)
    this.name = 'NotFoundError'
  }
}

/** The visitor's stored reaction changed between our read and our write. */
export class ConflictError extends Error {
  constructor() {
    super('Reaction changed concurrently')
    this.name = 'ConflictError'
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ValidationError'
  }
}

export interface ReactionStore {
  getReaction(postId: string, visitorId: string): Promise<string | null>
  /** Counts for a published post, or null if the post is missing or not published. */
  getCounts(postId: string): Promise<ReactionCounts | null>
  /**
   * Atomically move the visitor's reaction from `previous` to `next` (either may be null)
   * and adjust the post's counts. Throws ConflictError if `previous` no longer matches,
   * NotFoundError if the post is missing or not published.
   */
  switchReaction(postId: string, visitorId: string, previous: string | null, next: string | null): Promise<void>
  getReactions(visitorId: string, postIds: string[]): Promise<{ postId: string; emote: string }[]>
}

export const MAX_POST_IDS = 50
const MAX_ATTEMPTS = 3

export interface ReactResult {
  postId: string
  emote: string | null
  reactionCounts: ReactionCounts
}

export async function react(
  store: ReactionStore,
  allowedEmotes: ReadonlySet<string>,
  visitorId: string,
  postId: string,
  emote: string | null | undefined,
): Promise<ReactResult> {
  const next = emote ?? null
  if (!postId) throw new ValidationError('postId is required')
  if (next !== null && !allowedEmotes.has(next)) throw new ValidationError(`Unknown emote: ${next}`)

  for (let attempt = 1; ; attempt++) {
    const previous = await store.getReaction(postId, visitorId)
    try {
      if (previous !== next) await store.switchReaction(postId, visitorId, previous, next)
      break
    } catch (error) {
      if (error instanceof ConflictError && attempt < MAX_ATTEMPTS) continue
      throw error
    }
  }

  const counts = await store.getCounts(postId)
  if (counts === null) throw new NotFoundError()
  return { postId, emote: next, reactionCounts: counts }
}

export async function myReactions(
  store: ReactionStore,
  visitorId: string,
  postIds: string[],
): Promise<{ postId: string; emote: string }[]> {
  const unique = [...new Set(postIds.filter(Boolean))]
  if (unique.length === 0) return []
  if (unique.length > MAX_POST_IDS) throw new ValidationError(`At most ${MAX_POST_IDS} postIds per request`)
  return store.getReactions(visitorId, unique)
}
