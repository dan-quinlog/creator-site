// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_LIMIT,
  FILTER_BATCH,
  type FeedKey,
  type FeedQuery,
  InvalidArgumentError,
  MAX_LIMIT,
  MAX_ROUNDS,
  clampLimit,
  decodeToken,
  encodeToken,
  getFeed,
} from './feed'

const key = { id: 'p2', status: 'published', publishedAt: '2026-11-01T00:00:00Z' }

/**
 * Fake byStatus index (already newest first) with DynamoDB semantics: read `limit` items after
 * startKey, then apply the tag filter; LastEvaluatedKey is set whenever the read hit the limit.
 */
function fakeIndex(items: { id: string; tagIds: string[] }[]) {
  const rows = items.map((p, i) => ({
    ...p,
    title: p.id,
    body: '',
    status: 'published',
    publishedAt: new Date(Date.UTC(2026, 0, 1) - i * 86_400_000).toISOString(),
  }))
  const query = vi.fn<FeedQuery>(async (limit, startKey, tagId) => {
    const from = startKey ? rows.findIndex((r) => r.id === startKey.id) + 1 : 0
    const read = rows.slice(from, from + limit)
    const lastRead = read[read.length - 1]
    const lastKey: FeedKey | undefined =
      read.length === limit ? { id: lastRead.id, status: 'published', publishedAt: lastRead.publishedAt } : undefined
    return { items: tagId ? read.filter((r) => r.tagIds.includes(tagId)) : read, lastKey }
  })
  return { rows, query }
}

async function readAll(query: FeedQuery, limit: number, tagId?: string) {
  const ids: string[] = []
  let nextToken: string | null = null
  let calls = 0
  do {
    const page = await getFeed(query, { limit, nextToken, tagId })
    expect(page.items.length).toBeLessThanOrEqual(limit)
    ids.push(...page.items.map((p) => p.id))
    nextToken = page.nextToken
    if (++calls > 200) throw new Error('did not terminate')
  } while (nextToken)
  return ids
}

describe('clampLimit', () => {
  it('defaults and clamps', () => {
    expect(clampLimit(undefined)).toBe(DEFAULT_LIMIT)
    expect(clampLimit(null)).toBe(DEFAULT_LIMIT)
    expect(clampLimit(0)).toBe(1)
    expect(clampLimit(500)).toBe(MAX_LIMIT)
    expect(clampLimit(5.7)).toBe(5)
  })
})

describe('tokens', () => {
  it('round-trips an index key', () => {
    expect(decodeToken(encodeToken(key))).toEqual(key)
  })

  it.each([
    ['garbage', 'not-base64-json'],
    ['a draft key', encodeToken({ ...key, status: 'draft' })],
    ['extra fields', Buffer.from(JSON.stringify({ ...key, x: 1 })).toString('base64url')],
    ['missing fields', Buffer.from(JSON.stringify({ id: 'p2' })).toString('base64url')],
  ])('rejects %s', (_, token) => {
    expect(() => decodeToken(token)).toThrow(InvalidArgumentError)
  })
})

describe('getFeed', () => {
  it('maps items to public fields only', async () => {
    const query = vi.fn<FeedQuery>().mockResolvedValue({
      items: [
        {
          id: 'p1',
          title: 'Path',
          body: 'Stone',
          images: ['posts/a.jpg'],
          publishedAt: '2026-11-02T00:00:00Z',
          tagIds: ['t1'],
          status: 'published',
          owner: 'secret',
          reactionCounts: { love: 2 },
        },
        { id: 'p2', title: 'Deck', body: '', publishedAt: key.publishedAt, status: 'published' },
      ],
    })

    const page = await getFeed(query, { limit: 5 })

    expect(page.items).toEqual([
      {
        id: 'p1',
        title: 'Path',
        body: 'Stone',
        images: ['posts/a.jpg'],
        publishedAt: '2026-11-02T00:00:00Z',
        tagIds: ['t1'],
        reactionCounts: { love: 2 },
      },
      { id: 'p2', title: 'Deck', body: '', images: [], publishedAt: key.publishedAt, tagIds: [], reactionCounts: {} },
    ])
    expect(page.nextToken).toBeNull()
  })

  it('without a tag, reads exactly one page per call', async () => {
    const { query } = fakeIndex(Array.from({ length: 7 }, (_, i) => ({ id: `p${i}`, tagIds: [] })))
    await getFeed(query, { limit: 3 })
    expect(query).toHaveBeenCalledOnce()
    expect(query).toHaveBeenCalledWith(3, undefined, undefined)
  })

  it.each([1, 2, 3, 7, 20])('without a tag, pages through everything in order (limit %i)', async (limit) => {
    const { rows, query } = fakeIndex(Array.from({ length: 23 }, (_, i) => ({ id: `p${i}`, tagIds: [] })))
    expect(await readAll(query, limit)).toEqual(rows.map((r) => r.id))
  })

  it.each([1, 3, 10, 20])('with a tag, returns every match once, newest first (limit %i)', async (limit) => {
    // Every 7th post is tagged "weld", plus a cluster of 30 in a row.
    const posts = Array.from({ length: 400 }, (_, i) => ({
      id: `p${i}`,
      tagIds: i % 7 === 0 || (i >= 200 && i < 230) ? ['weld', 'other'] : ['other'],
    }))
    const { query } = fakeIndex(posts)
    const expected = posts.filter((p) => p.tagIds.includes('weld')).map((p) => p.id)
    expect(await readAll(query, limit, 'weld')).toEqual(expected)
  })

  it('passes the tag to the query and reads larger batches when filtering', async () => {
    const { query } = fakeIndex([{ id: 'p0', tagIds: ['t'] }])
    await getFeed(query, { tagId: 't' })
    expect(query).toHaveBeenCalledWith(FILTER_BATCH, undefined, 't')
  })

  it('stops after the read budget on a sparse tag and continues on the next call', async () => {
    const total = FILTER_BATCH * MAX_ROUNDS * 2 + 1
    const posts = Array.from({ length: total }, (_, i) => ({ id: `p${i}`, tagIds: i === total - 1 ? ['rare'] : [] }))
    const { query } = fakeIndex(posts)

    const first = await getFeed(query, { tagId: 'rare' })
    expect(query).toHaveBeenCalledTimes(MAX_ROUNDS)
    expect(first.items).toEqual([])
    expect(first.nextToken).not.toBeNull()

    expect(await readAll(query, 10, 'rare')).toEqual([`p${total - 1}`])
  })

  it('returns an empty page for a tag with no posts', async () => {
    const { query } = fakeIndex(Array.from({ length: 5 }, (_, i) => ({ id: `p${i}`, tagIds: [] })))
    expect(await getFeed(query, { tagId: 'none' })).toEqual({ items: [], nextToken: null })
  })

  it('rejects an oversized tagId and treats an empty one as no filter', async () => {
    const { query } = fakeIndex([{ id: 'p0', tagIds: [] }])
    await expect(getFeed(query, { tagId: 'x'.repeat(65) })).rejects.toThrow(InvalidArgumentError)
    expect((await getFeed(query, { tagId: '' })).items).toHaveLength(1)
  })
})
