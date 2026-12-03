import { type FormEvent, useState } from 'react'
import { sortTags } from '../lib/tags'
import type { Tag } from '../types/post'
import type { OwnerApi } from './api'
import { MAX_TAG_LENGTH, validateTagName } from './tagNames'

interface TagsPageProps {
  api: Pick<OwnerApi, 'createTag' | 'renameTag' | 'deleteTag'>
  tags: Tag[]
  onTagsChange: (tags: Tag[]) => void
}

export function TagsPage({ api, tags, onTagsChange }: TagsPageProps) {
  const [newName, setNewName] = useState('')
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  const add = (event: FormEvent) => {
    event.preventDefault()
    const problem = validateTagName(newName, tags)
    if (problem) return setError(problem)
    void run(async () => {
      const tag = await api.createTag(newName)
      onTagsChange([...tags, tag])
      setNewName('')
    })
  }

  const saveRename = (event: FormEvent) => {
    event.preventDefault()
    if (!editing) return
    const problem = validateTagName(editing.name, tags, editing.id)
    if (problem) return setError(problem)
    void run(async () => {
      const renamed = await api.renameTag(editing.id, editing.name)
      onTagsChange(tags.map((t) => (t.id === renamed.id ? renamed : t)))
      setEditing(null)
    })
  }

  const remove = (id: string) =>
    run(async () => {
      await api.deleteTag(id)
      onTagsChange(tags.filter((t) => t.id !== id))
      setConfirmingDelete(null)
    })

  return (
    <section className="admin-section" aria-labelledby="tags-heading">
      <h2 id="tags-heading">Tags</h2>
      <p className="admin-hint">
        Tags group your posts: project types (Welding), specific projects (A-Frame Automation), or series
        (Billy&apos;s Corner). Visitors can filter the feed by any tag.
      </p>

      <form className="admin-inline-form" onSubmit={add}>
        <label htmlFor="new-tag">New tag</label>
        <input
          id="new-tag"
          value={newName}
          maxLength={MAX_TAG_LENGTH + 10}
          onChange={(e) => setNewName(e.target.value)}
        />
        <button type="submit" className="button" disabled={busy}>
          Add tag
        </button>
      </form>

      {error && (
        <p role="alert" className="admin-error">
          {error}
        </p>
      )}

      {tags.length === 0 ? (
        <p className="admin-empty">No tags yet.</p>
      ) : (
        <ul className="admin-list" aria-label="Tags">
          {sortTags(tags).map((tag) => (
            <li key={tag.id} className="admin-row">
              {editing?.id === tag.id ? (
                <form className="admin-inline-form" onSubmit={saveRename}>
                  <label className="visually-hidden" htmlFor={`rename-${tag.id}`}>
                    New name for {tag.name}
                  </label>
                  <input
                    id={`rename-${tag.id}`}
                    value={editing.name}
                    autoFocus
                    onChange={(e) => setEditing({ id: tag.id, name: e.target.value })}
                  />
                  <button type="submit" className="button" disabled={busy}>
                    Save
                  </button>
                  <button type="button" className="admin-link" onClick={() => setEditing(null)}>
                    Cancel
                  </button>
                </form>
              ) : confirmingDelete === tag.id ? (
                <div className="admin-confirm" role="group" aria-label={`Confirm deleting ${tag.name}`}>
                  <span>
                    Delete &ldquo;{tag.name}&rdquo;? It will be removed from any posts that use it.
                  </span>
                  <button type="button" className="button button--danger" disabled={busy} onClick={() => remove(tag.id)}>
                    Delete tag
                  </button>
                  <button type="button" className="admin-link" onClick={() => setConfirmingDelete(null)}>
                    Keep it
                  </button>
                </div>
              ) : (
                <>
                  <span className="admin-row__title">{tag.name}</span>
                  <span className="admin-row__actions">
                    <button
                      type="button"
                      className="admin-link"
                      aria-label={`Rename ${tag.name}`}
                      onClick={() => setEditing({ id: tag.id, name: tag.name })}
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      className="admin-link admin-link--danger"
                      aria-label={`Delete ${tag.name}`}
                      onClick={() => setConfirmingDelete(tag.id)}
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
