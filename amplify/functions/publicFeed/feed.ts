export const DEFAULT_LIMIT = 10
export const MAX_LIMIT = 20
/** Upper bound on index reads per request when filtering, so a rare tag can't cause a long scan. */
export const MAX_ROUNDS = 5
/** Items read per round when filtering by tag (most may not match). */
export const FILTER_BATCH = 50

/** The fields a visitor may see. Anything else on the item (status, owner, etc.) is dropped. */
export interface PublicPost {
  id: string
  title: string
  body: string
  images: string[]
  publishedAt: string
  tagIds: string[]
  reactionCounts: Record<string, number>
}

export type FeedKey = { id: string; status: string; publishedAt: string }

/**
 * Query the byStatus index for status = published, newest first, starting after `startKey`.
 * With `tagId`, only items whose tagIds contain it are returned (DynamoDB applies the filter after
 * reading `limit` items, so a page can come back short with a lastKey).
 */
export type FeedQuery = (
  limit: number,
  startKey: FeedKey | undefined,
  tagId: string | undefined,
) => Promise<{ items: Record<string, unknown>[]; lastKey?: FeedKey }>

export class InvalidArgumentError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidArgumentError'
  }
}

export function clampLimit(limit: number | null | undefined): number {
  if (limit == null || !Number.isFinite(limit)) return DEFAULT_LIMIT
  return Math.max(1, Math.min(Math.trunc(limit), MAX_LIMIT))
}

export function encodeToken(key: FeedKey): string {
  return Buffer.from(JSON.stringify(key), 'utf8').toString('base64url')
}

/** Accepts only tokens shaped like a published-post index key. */
export function decodeToken(token: string): FeedKey {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'))
    if (
      parsed &&
      typeof parsed === 'object' &&
      Object.keys(parsed).length === 3 &&
      typeof (parsed as FeedKey).id === 'string' &&
      (parsed as FeedKey).status === 'published' &&
      typeof (parsed as FeedKey).publishedAt === 'string'
    ) {
      const { id, status, publishedAt } = parsed as FeedKey
      return { id, status, publishedAt }
    }
  } catch {
    // fall through
  }
  throw new InvalidArgumentError('Invalid nextToken')
}

function checkTagId(tagId: string | null | undefined): string | undefined {
  if (tagId == null || tagId === '') return undefined
  if (tagId.length > 64) throw new InvalidArgumentError('Invalid tagId')
  return tagId
}

const keyOf = (item: Record<string, unknown>): FeedKey => ({
  id: String(item.id),
  status: 'published',
  publishedAt: String(item.publishedAt),
})

export function toPublicPost(item: Record<string, unknown>): PublicPost {
  return {
    id: String(item.id),
    title: String(item.title ?? ''),
    body: String(item.body ?? ''),
    images: Array.isArray(item.images) ? item.images.map(String) : [],
    publishedAt: String(item.publishedAt),
    tagIds: Array.isArray(item.tagIds) ? item.tagIds.map(String) : [],
    reactionCounts: (item.reactionCounts as Record<string, number> | undefined) ?? {},
  }
}

export async function getFeed(
  query: FeedQuery,
  args: { limit?: number | null; nextToken?: string | null; tagId?: string | null },
): Promise<{ items: PublicPost[]; nextToken: string | null }> {
  const limit = clampLimit(args.limit)
  const tagId = checkTagId(args.tagId)
  let startKey = args.nextToken ? decodeToken(args.nextToken) : undefined
  const items: Record<string, unknown>[] = []

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const batchSize = tagId ? FILTER_BATCH : limit - items.length
    const { items: batch, lastKey } = await query(batchSize, startKey, tagId)

    const room = limit - items.length
    items.push(...batch.slice(0, room))
    const page = items.map(toPublicPost)

    // Page full with matches left over: resume right after the last item we return.
    if (batch.length > room) return { items: page, nextToken: encodeToken(keyOf(items[items.length - 1])) }
    // Nothing more to read.
    if (!lastKey) return { items: page, nextToken: null }
    // Page full exactly: resume where DynamoDB stopped.
    if (items.length === limit) return { items: page, nextToken: encodeToken(lastKey) }

    startKey = lastKey
  }

  // Read budget spent on a sparse tag: return what we have; the client asks for more.
  return { items: items.map(toPublicPost), nextToken: startKey ? encodeToken(startKey) : null }
}
