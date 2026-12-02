import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { applyReaction, type ReactionCounts } from '../lib/reactions'
import type { Post } from '../types/post'
import type { PublicApi } from './publicApi'

export const PAGE_SIZE = 10

/** idle: more pages may exist · loading: a page is in flight · error: last load failed · done: no more pages */
export type FeedStatus = 'idle' | 'loading' | 'error' | 'done'

interface State {
  posts: Post[]
  nextToken: string | null
  status: FeedStatus
}

type Action =
  | { type: 'request' }
  | { type: 'loaded'; items: Post[]; nextToken: string | null }
  | { type: 'failed' }
  | { type: 'counts'; postId: string; counts: ReactionCounts }

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'request':
      return state.status === 'idle' || state.status === 'error' ? { ...state, status: 'loading' } : state
    case 'loaded': {
      const seen = new Set(state.posts.map((p) => p.id))
      return {
        posts: [...state.posts, ...action.items.filter((p) => !seen.has(p.id))],
        nextToken: action.nextToken,
        status: action.nextToken ? 'idle' : 'done',
      }
    }
    case 'failed':
      return { ...state, status: 'error' }
    case 'counts':
      return {
        ...state,
        posts: state.posts.map((p) => (p.id === action.postId ? { ...p, reactionCounts: action.counts } : p)),
      }
  }
}

/**
 * One tag's feed (or the whole feed when tagId is null). Render the owning component with
 * `key={tagId}` so switching tags starts a fresh feed instead of mixing pages.
 */
export function useFeed(api: PublicApi, tagId: string | null, pageSize = PAGE_SIZE) {
  const [state, dispatch] = useReducer(reducer, { posts: [], nextToken: null, status: 'loading' })
  const [myReactions, setMyReactions] = useState<Record<string, string | null>>({})
  const [notice, setNotice] = useState<string | null>(null)

  // Load a page whenever we enter the loading state.
  useEffect(() => {
    if (state.status !== 'loading') return
    let cancelled = false
    api.fetchFeed({ tagId, nextToken: state.nextToken, limit: pageSize }).then(
      (page) => {
        if (!cancelled) dispatch({ type: 'loaded', items: page.items, nextToken: page.nextToken })
      },
      () => {
        if (!cancelled) dispatch({ type: 'failed' })
      },
    )
    return () => {
      cancelled = true
    }
  }, [api, tagId, pageSize, state.status, state.nextToken])

  // Look up the visitor's own reactions for posts we haven't checked yet.
  const checked = useRef(new Set<string>())
  useEffect(() => {
    const ids = state.posts.map((p) => p.id).filter((id) => !checked.current.has(id))
    if (ids.length === 0) return
    ids.forEach((id) => checked.current.add(id))
    api.myReactions(ids).then(
      (found) => setMyReactions((m) => ({ ...found, ...m })),
      () => ids.forEach((id) => checked.current.delete(id)),
    )
  }, [api, state.posts])

  const loadMore = useCallback(() => dispatch({ type: 'request' }), [])

  // Only the latest reaction request per post may update or roll back that post.
  const latest = useRef(new Map<string, number>())
  const postsRef = useRef(state.posts)
  const mineRef = useRef(myReactions)
  useEffect(() => {
    postsRef.current = state.posts
    mineRef.current = myReactions
  })

  const react = useCallback(
    (postId: string, emote: string | null) => {
      const post = postsRef.current.find((p) => p.id === postId)
      if (!post) return
      const previous = mineRef.current[postId] ?? null
      const previousCounts = post.reactionCounts
      const request = (latest.current.get(postId) ?? 0) + 1
      latest.current.set(postId, request)

      setNotice(null)
      setMyReactions((m) => ({ ...m, [postId]: emote }))
      dispatch({ type: 'counts', postId, counts: applyReaction(previousCounts, previous, emote) })

      api.react(postId, emote).then(
        (counts) => {
          if (latest.current.get(postId) === request) dispatch({ type: 'counts', postId, counts })
        },
        () => {
          if (latest.current.get(postId) !== request) return
          setMyReactions((m) => ({ ...m, [postId]: previous }))
          dispatch({ type: 'counts', postId, counts: previousCounts })
          setNotice("Your reaction couldn't be saved. Please try again.")
        },
      )
    },
    [api],
  )

  return { ...state, myReactions, notice, loadMore, react }
}
