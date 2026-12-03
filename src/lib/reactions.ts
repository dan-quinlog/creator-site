import type { ReactionEmote } from '../config/business'

export type ReactionCounts = Record<string, number>

/**
 * Returns new counts after a visitor changes their reaction from `previous` to `next`.
 * Either may be null (no reaction). Counts never go below zero.
 */
export function applyReaction(
  counts: ReactionCounts,
  previous: string | null,
  next: string | null,
): ReactionCounts {
  if (previous === next) return counts
  const result = { ...counts }
  if (previous) result[previous] = Math.max(0, (result[previous] ?? 0) - 1)
  if (next) result[next] = (result[next] ?? 0) + 1
  return result
}

export function totalReactions(counts: ReactionCounts, emotes: ReactionEmote[]): number {
  return emotes.reduce((sum, e) => sum + (counts[e.id] ?? 0), 0)
}

/** The most-used emotes with at least one reaction, ties broken by config order. */
export function topReactions(counts: ReactionCounts, emotes: ReactionEmote[], limit = 3): ReactionEmote[] {
  return emotes
    .filter((e) => (counts[e.id] ?? 0) > 0)
    .map((e, order) => ({ e, order, n: counts[e.id] }))
    .sort((a, b) => b.n - a.n || a.order - b.order)
    .slice(0, limit)
    .map(({ e }) => e)
}
