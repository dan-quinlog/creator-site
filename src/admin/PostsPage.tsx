import { useEffect, useState } from 'react'
import { business } from '../config/business'
import { topReactions, totalReactions } from '../lib/reactions'
import { resolveTags } from '../lib/tags'
import type { Tag } from '../types/post'
import type { AdminPost, OwnerApi, PostStatus } from './api'
import type { PreparedImage } from './images'
import { PostEditor } from './PostEditor'

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' })

interface PostsPageProps {
  api: OwnerApi
  tags: Tag[]
  onTagCreated: (tag: Tag) => void
  prepareImage: (file: File) => Promise<PreparedImage>
}

type View = { mode: 'list' } | { mode: 'edit'; post?: AdminPost }

export function PostsPage({ api, tags, onTagCreated, prepareImage }: PostsPageProps) {
  const [view, setView] = useState<View>({ mode: 'list' })
  const [status, setStatus] = useState<PostStatus>('published')
  const [posts, setPosts] = useState<AdminPost[] | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Reload whenever the list is shown or the status tab changes. Callers reset posts to null
  // (the loading state) in the event that triggers the reload.
  useEffect(() => {
    if (view.mode !== 'list') return
    let cancelled = false
    api.listPosts(status).then(
      (loaded) => {
        if (!cancelled) setPosts(loaded)
      },
      (e: unknown) => {
        if (cancelled) return
        setError(e instanceof Error ? e.message : 'Posts could not be loaded.')
        setPosts([])
      },
    )
    return () => {
      cancelled = true
    }
  }, [api, status, view.mode])

  const showList = (nextStatus: PostStatus) => {
    setPosts(null)
    setError(null)
    setStatus(nextStatus)
    setView({ mode: 'list' })
  }

  const remove = async (post: AdminPost) => {
    setBusy(true)
    setError(null)
    try {
      await api.deletePost(post)
      setPosts((ps) => ps?.filter((p) => p.id !== post.id) ?? null)
      setNotice(`Deleted "${post.title}".`)
      setConfirmingDelete(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The post could not be deleted.')
    } finally {
      setBusy(false)
    }
  }

  if (view.mode === 'edit') {
    return (
      <PostEditor
        api={api}
        tags={tags}
        post={view.post}
        prepareImage={prepareImage}
        onTagCreated={onTagCreated}
        onCancel={() => showList(status)}
        onSaved={(saved) => {
          setNotice(saved.status === 'published' ? `Published "${saved.title}".` : `Saved draft "${saved.title}".`)
          showList(saved.status)
        }}
      />
    )
  }

  return (
    <section className="admin-section" aria-labelledby="posts-heading">
      <div className="admin-section__header">
        <h2 id="posts-heading">Posts</h2>
        <button
          type="button"
          className="button"
          onClick={() => {
            setNotice(null)
            setView({ mode: 'edit' })
          }}
        >
          New post
        </button>
      </div>

      <div className="admin-tabs" role="group" aria-label="Post status">
        {(['published', 'draft'] as const).map((s) => (
          <button
            key={s}
            type="button"
            className="admin-tab"
            aria-pressed={status === s}
            onClick={() => {
              setNotice(null)
              if (s !== status) showList(s)
            }}
          >
            {s === 'published' ? 'Published' : 'Drafts'}
          </button>
        ))}
      </div>

      {notice && (
        <p role="status" className="admin-notice">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="admin-error">
          {error}
        </p>
      )}

      {posts === null ? (
        <p className="admin-empty">Loading…</p>
      ) : posts.length === 0 ? (
        <p className="admin-empty">{status === 'published' ? 'Nothing published yet.' : 'No drafts.'}</p>
      ) : (
        <ul className="admin-list" aria-label={status === 'published' ? 'Published posts' : 'Drafts'}>
          {posts.map((post) => (
            <li key={post.id} className="admin-row">
              {confirmingDelete === post.id ? (
                <div className="admin-confirm" role="group" aria-label={`Confirm deleting ${post.title}`}>
                  <span>
                    Delete &ldquo;{post.title}&rdquo;? Its photos and reactions are deleted too. This can&apos;t be undone.
                  </span>
                  <button type="button" className="button button--danger" disabled={busy} onClick={() => void remove(post)}>
                    Delete post
                  </button>
                  <button type="button" className="admin-link" onClick={() => setConfirmingDelete(null)}>
                    Keep it
                  </button>
                </div>
              ) : (
                <>
                  <span className="admin-row__main">
                    <span className="admin-row__title">{post.title}</span>
                    <span className="admin-row__meta">
                      {dateFormat.format(new Date(post.publishedAt))}
                      {' · '}
                      {post.images.length} {post.images.length === 1 ? 'photo' : 'photos'}
                      {' · '}
                      <ReactionSummary counts={post.reactionCounts} />
                      {resolveTags(post.tagIds, tags).map((t) => (
                        <span key={t.id} className="admin-tag">
                          {t.name}
                        </span>
                      ))}
                    </span>
                  </span>
                  <span className="admin-row__actions">
                    <button
                      type="button"
                      className="admin-link"
                      aria-label={`Edit ${post.title}`}
                      onClick={() => {
                        setNotice(null)
                        setView({ mode: 'edit', post })
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="admin-link admin-link--danger"
                      aria-label={`Delete ${post.title}`}
                      onClick={() => setConfirmingDelete(post.id)}
                    >
                      Delete
                    </button>
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** "12 reactions" plus the top emotes, from the post's live counts. */
function ReactionSummary({ counts }: { counts: Record<string, number> }) {
  const total = totalReactions(counts, business.reactions)
  if (total === 0) return <span>No reactions yet</span>
  const top = topReactions(counts, business.reactions)
  return (
    <span title={top.map((e) => `${e.label}: ${counts[e.id]}`).join(', ')}>
      <span aria-hidden="true">{top.map((e) => e.emoji).join('')} </span>
      {total} {total === 1 ? 'reaction' : 'reactions'}
      <span className="visually-hidden"> ({top.map((e) => `${e.label} ${counts[e.id]}`).join(', ')})</span>
    </span>
  )
}
