export const DEFAULT_LIMIT = 10
export const MAX_LIMIT = 20

/** The fields a visitor may see. Anything else on the item (status, owner, etc.) is dropped. */
export interface PublicPost {
  id: string
  title: string
  body: string
  images: string[]
  publishedAt: string
  reactionCounts: Record<string, number>
}

export type FeedKey = { id: string; status: string; publishedAt: string }

export interface FeedQuery {
  /** Query the byStatus index for status = published, newest first. */
  (limit: number, startKey?: FeedKey): Promise<{ items: Record<string, unknown>[]; lastKey?: FeedKey }>
}

export class InvalidTokenError extends Error {
  constructor() {
    super('Invalid nextToken')
    this.name = 'InvalidTokenError'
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
  throw new InvalidTokenError()
}

export function toPublicPost(item: Record<string, unknown>): PublicPost {
  return {
    id: String(item.id),
    title: String(item.title ?? ''),
    body: String(item.body ?? ''),
    images: Array.isArray(item.images) ? item.images.map(String) : [],
    publishedAt: String(item.publishedAt),
    reactionCounts: (item.reactionCounts as Record<string, number> | undefined) ?? {},
  }
}

export async function getFeed(
  query: FeedQuery,
  args: { limit?: number | null; nextToken?: string | null },
): Promise<{ items: PublicPost[]; nextToken: string | null }> {
  const startKey = args.nextToken ? decodeToken(args.nextToken) : undefined
  const { items, lastKey } = await query(clampLimit(args.limit), startKey)
  return {
    items: items.map(toPublicPost),
    nextToken: lastKey ? encodeToken(lastKey) : null,
  }
}
