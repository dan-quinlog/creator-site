import { describe, expect, it } from 'vitest'
import { testEmotes } from '../test/fixtures'
import { applyReaction, topReactions, totalReactions } from './reactions'

describe('applyReaction', () => {
  it('adds a first reaction', () => {
    expect(applyReaction({}, null, 'love')).toEqual({ love: 1 })
  })

  it('moves a reaction from one emote to another', () => {
    expect(applyReaction({ love: 3, wow: 1 }, 'love', 'wow')).toEqual({ love: 2, wow: 2 })
  })

  it('removes a reaction', () => {
    expect(applyReaction({ love: 1 }, 'love', null)).toEqual({ love: 0 })
  })

  it('never goes below zero', () => {
    expect(applyReaction({}, 'love', null)).toEqual({ love: 0 })
  })

  it('returns the same object when nothing changes', () => {
    const counts = { love: 2 }
    expect(applyReaction(counts, 'love', 'love')).toBe(counts)
  })

  it('does not mutate the input', () => {
    const counts = { love: 2 }
    applyReaction(counts, 'love', 'wow')
    expect(counts).toEqual({ love: 2 })
  })
})

describe('totalReactions', () => {
  it('sums only configured emotes', () => {
    expect(totalReactions({ love: 2, wow: 3, retired: 9 }, testEmotes)).toBe(5)
  })
})

describe('topReactions', () => {
  it('orders by count, breaks ties by config order, and skips zeros', () => {
    const top = topReactions({ love: 1, wow: 4, fern: 1 }, testEmotes)
    expect(top.map((e) => e.id)).toEqual(['wow', 'love', 'fern'])
    expect(topReactions({ love: 0 }, testEmotes)).toEqual([])
  })

  it('respects the limit', () => {
    expect(topReactions({ love: 1, wow: 2, fern: 3 }, testEmotes, 2).map((e) => e.id)).toEqual(['fern', 'wow'])
  })
})
