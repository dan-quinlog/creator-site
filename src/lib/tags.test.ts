import { describe, expect, it } from 'vitest'
import { makePost, testTags } from '../test/fixtures'
import { filterByTag, resolveTags, sortTags } from './tags'

describe('filterByTag', () => {
  const posts = [
    makePost({ id: 'new', tagIds: ['t-weld'] }),
    makePost({ id: 'mid', tagIds: ['t-billy'] }),
    makePost({ id: 'old', tagIds: ['t-billy', 't-weld'] }),
  ]

  it('returns everything when no tag is selected', () => {
    expect(filterByTag(posts, null)).toBe(posts)
  })

  it('keeps only tagged posts in their original (newest-first) order', () => {
    expect(filterByTag(posts, 't-weld').map((p) => p.id)).toEqual(['new', 'old'])
  })
})

describe('resolveTags', () => {
  it("keeps the post's order and skips deleted tags", () => {
    expect(resolveTags(['t-billy', 'gone', 't-weld'], testTags).map((t) => t.name)).toEqual([
      "Billy's Corner",
      'Welding',
    ])
  })
})

describe('sortTags', () => {
  it('sorts by name, ignoring case, without mutating', () => {
    const tags = [...testTags, { id: 'x', name: 'abc' }]
    expect(sortTags(tags).map((t) => t.name)).toEqual(['A-Frame Automation', 'abc', "Billy's Corner", 'Welding'])
    expect(tags[0].name).toBe('Welding')
  })
})
