import { useEffect, useRef } from 'react'
import type { FeedStatus } from '../feed/useFeed'

interface LoadMoreProps {
  status: FeedStatus
  hasPosts: boolean
  onLoadMore: () => void
}

/**
 * Bottom of the feed. While more pages exist, an invisible sentinel loads the next page as it
 * scrolls into view (a little early, so scrolling feels continuous). The button is the fallback
 * for browsers without IntersectionObserver and for keyboard users.
 */
export function LoadMore({ status, hasPosts, onLoadMore }: LoadMoreProps) {
  const sentinel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (status !== 'idle' || !sentinel.current || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) onLoadMore()
      },
      { rootMargin: '800px 0px' },
    )
    observer.observe(sentinel.current)
    return () => observer.disconnect()
  }, [status, onLoadMore])

  return (
    <div className="load-more">
      <div ref={sentinel} data-testid="feed-sentinel" />
      {status === 'loading' && (
        <p role="status" className="load-more__status">
          {hasPosts ? 'Loading more projects…' : 'Loading projects…'}
        </p>
      )}
      {status === 'error' && (
        <p role="alert" className="load-more__status">
          Projects couldn&apos;t be loaded.{' '}
          <button type="button" className="load-more__button" onClick={onLoadMore}>
            Try again
          </button>
        </p>
      )}
      {status === 'idle' && (
        <button type="button" className="load-more__button" onClick={onLoadMore}>
          Load more projects
        </button>
      )}
      {status === 'done' && hasPosts && <p className="load-more__status">You&apos;re all caught up.</p>}
    </div>
  )
}
