// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_LIMIT,
  type FeedQuery,
  InvalidTokenError,
  MAX_LIMIT,
  clampLimit,
  decodeToken,
  encodeToken,
  getFeed,
} from './feed'

const key = { id: 'p2', status: 'published', publishedAt: '2026-11-01T00:00:00Z' }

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
    expect(() => decodeToken(token)).toThrow(InvalidTokenError)
  })
})

describe('getFeed', () => {
  it('maps items to public fields only and pages with an opaque token', async () => {
    const query = vi.fn<FeedQuery>().mockResolvedValue({
      items: [
        {
          id: 'p1',
          title: 'Path',
          body: 'Stone',
          images: ['posts/a.jpg'],
          publishedAt: '2026-11-02T00:00:00Z',
          status: 'published',
          owner: 'secret',
          reactionCounts: { love: 2 },
        },
        { id: 'p2', title: 'Deck', body: '', publishedAt: key.publishedAt, status: 'published' },
      ],
      lastKey: key,
    })

    const page = await getFeed(query, { limit: 2 })

    expect(query).toHaveBeenCalledWith(2, undefined)
    expect(page.items).toEqual([
      {
        id: 'p1',
        title: 'Path',
        body: 'Stone',
        images: ['posts/a.jpg'],
        publishedAt: '2026-11-02T00:00:00Z',
        reactionCounts: { love: 2 },
      },
      { id: 'p2', title: 'Deck', body: '', images: [], publishedAt: key.publishedAt, reactionCounts: {} },
    ])
    expect(page.nextToken).toBe(encodeToken(key))
  })

  it('passes the decoded start key and ends with a null token', async () => {
    const query = vi.fn<FeedQuery>().mockResolvedValue({ items: [] })
    const page = await getFeed(query, { nextToken: encodeToken(key) })
    expect(query).toHaveBeenCalledWith(DEFAULT_LIMIT, key)
    expect(page.nextToken).toBeNull()
  })
})
