import { useEffect, useState } from 'react'
import { business } from '../config/business'
import type { Tag } from '../types/post'
import type { OwnerApi } from './api'
import type { PreparedImage } from './images'
import { PostsPage } from './PostsPage'
import { TagsPage } from './TagsPage'
import './admin.css'

interface AdminShellProps {
  api: OwnerApi
  prepareImage: (file: File) => Promise<PreparedImage>
  ownerEmail?: string
  onSignOut: () => void
}

type Page = 'posts' | 'tags'

/** The signed-in owner's workspace. Tags load once and are shared by both pages. */
export function AdminShell({ api, prepareImage, ownerEmail, onSignOut }: AdminShellProps) {
  const [page, setPage] = useState<Page>('posts')
  const [tags, setTags] = useState<Tag[]>([])
  const [tagError, setTagError] = useState<string | null>(null)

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
          {(['posts', 'tags'] as const).map((p) => (
            <button
              key={p}
              type="button"
              className="admin-tab"
              aria-current={page === p ? 'page' : undefined}
              onClick={() => setPage(p)}
            >
              {p === 'posts' ? 'Posts' : 'Tags'}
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
        ) : (
          <TagsPage api={api} tags={tags} onTagsChange={setTags} />
        )}
      </main>
    </div>
  )
}
