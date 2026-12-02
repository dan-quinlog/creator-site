import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LoadMore } from './LoadMore'

type Callback = (entries: { isIntersecting: boolean }[]) => void

function mockIntersectionObserver() {
  const observers: { callback: Callback; options?: IntersectionObserverInit; disconnect: ReturnType<typeof vi.fn> }[] = []
  class FakeObserver {
    disconnect = vi.fn()
    constructor(callback: Callback, options?: IntersectionObserverInit) {
      observers.push({ callback, options, disconnect: this.disconnect })
    }
    observe() {}
  }
  vi.stubGlobal('IntersectionObserver', FakeObserver)
  return observers
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('LoadMore', () => {
  it('loads the next page as the sentinel nears the viewport', () => {
    const observers = mockIntersectionObserver()
    const onLoadMore = vi.fn()
    render(<LoadMore status="idle" hasPosts onLoadMore={onLoadMore} />)

    expect(observers).toHaveLength(1)
    expect(observers[0].options?.rootMargin).toBe('800px 0px')
    observers[0].callback([{ isIntersecting: false }])
    expect(onLoadMore).not.toHaveBeenCalled()
    observers[0].callback([{ isIntersecting: true }])
    expect(onLoadMore).toHaveBeenCalledOnce()
  })

  it('stops observing while a page loads and when the feed ends', () => {
    const observers = mockIntersectionObserver()
    const { rerender } = render(<LoadMore status="idle" hasPosts onLoadMore={() => {}} />)
    rerender(<LoadMore status="loading" hasPosts onLoadMore={() => {}} />)
    expect(observers[0].disconnect).toHaveBeenCalled()
    rerender(<LoadMore status="done" hasPosts onLoadMore={() => {}} />)
    expect(observers).toHaveLength(1)
    expect(screen.getByText("You're all caught up.")).toBeInTheDocument()
  })

  it('works without IntersectionObserver through the button', async () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    const onLoadMore = vi.fn()
    render(<LoadMore status="idle" hasPosts onLoadMore={onLoadMore} />)
    await userEvent.click(screen.getByRole('button', { name: 'Load more projects' }))
    expect(onLoadMore).toHaveBeenCalledOnce()
  })

  it('announces loading and offers a retry after an error', async () => {
    const onLoadMore = vi.fn()
    const { rerender } = render(<LoadMore status="loading" hasPosts={false} onLoadMore={onLoadMore} />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading projects…')
    rerender(<LoadMore status="error" hasPosts onLoadMore={onLoadMore} />)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onLoadMore).toHaveBeenCalledOnce()
  })

  it('says nothing at the end of an empty feed (the feed shows its own empty state)', () => {
    const { container } = render(<LoadMore status="done" hasPosts={false} onLoadMore={() => {}} />)
    expect(container).not.toHaveTextContent(/caught up/)
  })
})
