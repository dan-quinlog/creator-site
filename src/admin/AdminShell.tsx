import { useCallback, useEffect, useState } from 'react'
import { business } from '../config/business'
import type { Tag } from '../types/post'
import type { OwnerApi } from './api'
import type { PreparedImage } from './images'
import { InboxPage } from './InboxPage'
import { SettingsPage } from './SettingsPage'
import { PostsPage } from './PostsPage'
import { TagsPage } from './TagsPage'
import './admin.css'

interface AdminShellProps {
  api: OwnerApi
  prepareImage: (file: File) => Promise<PreparedImage>
  ownerEmail?: string
  onSignOut: () => void
}

type Page = 'posts' | 'inbox' | 'tags' | 'settings'

const PAGES: { page: Page; label: string }[] = [
  { page: 'posts', label: 'Posts' },
  { page: 'inbox', label: 'Inbox' },
  { page: 'tags', label: 'Tags' },
  { page: 'settings', label: 'Settings' },
]

/** The signed-in owner's workspace. Tags load once and are shared by both pages. */
export function AdminShell({ api, prepareImage, ownerEmail, onSignOut }: AdminShellProps) {
  const [page, setPage] = useState<Page>('posts')
  const [tags, setTags] = useState<Tag[]>([])
  const [tagError, setTagError] = useState<string | null>(null)
  const [newMessages, setNewMessages] = useState(0)

  const refreshNewCount = useCallback(() => {
    api.listContactRequests('new').then(
      (requests) => setNewMessages(requests.length),
      () => {},
    )
  }, [api])

  useEffect(refreshNewCount, [refreshNewCount])

  useEffect(() => {
    api.listTags().then(setTags, (e: unknown) =>
      setTagError(e instanceof Error ? e.message : 'Tags could not be loaded.'),
    )
  }, [api])

  return (
    <div className="admin">
      <header className="admin__header">
        <div>
          <p className="admin__brand">{business.name}</p>
          <p className="admin__subtitle">Owner tools{ownerEmail ? ` · ${ownerEmail}` : ''}</p>
        </div>
        <nav aria-label="Owner tools" className="admin__nav">
          {PAGES.map(({ page: p, label }) => (
            <button
              key={p}
              type="button"
              className="admin-tab"
              aria-current={page === p ? 'page' : undefined}
              aria-label={p === 'inbox' && newMessages > 0 ? `Inbox, ${newMessages} new` : undefined}
              onClick={() => setPage(p)}
            >
              {label}
              {p === 'inbox' && newMessages > 0 && (
                <span className="admin-count" aria-hidden="true">
                  {newMessages}
                </span>
              )}
            </button>
          ))}
          <a className="admin-link" href="/">
            View site
          </a>
          <button type="button" className="admin-link" onClick={onSignOut}>
            Sign out
          </button>
        </nav>
      </header>

      <main className="admin__main">
        {tagError && (
          <p role="alert" className="admin-error">
            {tagError}
          </p>
        )}
        {page === 'posts' ? (
          <PostsPage
            api={api}
            tags={tags}
            prepareImage={prepareImage}
            onTagCreated={(tag) => setTags((ts) => [...ts, tag])}
          />
        ) : page === 'inbox' ? (
          <InboxPage api={api} businessName={business.name} onChanged={refreshNewCount} />
        ) : page === 'settings' ? (
          <SettingsPage api={api} ownerEmail={ownerEmail} />
        ) : (
          <TagsPage api={api} tags={tags} onTagsChange={setTags} />
        )}
      </main>
    </div>
  )
}
