import { type FormEvent, useEffect, useRef, useState } from 'react'
import { sortTags } from '../lib/tags'
import { MAX_POST_IMAGES, type Tag } from '../types/post'
import type { AdminPost, OwnerApi, PostInput, PostStatus } from './api'
import { fromDateInput, toDateInput } from './dates'
import type { PreparedImage } from './images'
import { validateTagName } from './tagNames'

export type EditorApi = Pick<OwnerApi, 'createPost' | 'updatePost' | 'createTag' | 'uploadImage' | 'deleteImages' | 'imageUrl'>

interface PostEditorProps {
  api: EditorApi
  tags: Tag[]
  /** The post being edited; omit to create a new one. */
  post?: AdminPost
  prepareImage: (file: File) => Promise<PreparedImage>
  onTagCreated: (tag: Tag) => void
  onSaved: (post: AdminPost) => void
  onCancel: () => void
}

interface Photo {
  localId: string
  key?: string
  previewUrl?: string
  state: 'uploading' | 'ready' | 'error'
  error?: string
  /** Uploaded during this edit (delete it if the edit is abandoned or it's removed). */
  isNew: boolean
}

let nextLocalId = 0
const localId = () => `photo-${++nextLocalId}`

export function PostEditor({ api, tags, post, prepareImage, onTagCreated, onSaved, onCancel }: PostEditorProps) {
  const [title, setTitle] = useState(post?.title ?? '')
  const [body, setBody] = useState(post?.body ?? '')
  const [date, setDate] = useState(() => toDateInput(post?.publishedAt ?? new Date().toISOString()))
  const [tagIds, setTagIds] = useState<string[]>(post?.tagIds ?? [])
  const [photos, setPhotos] = useState<Photo[]>(
    () => post?.images.map((key) => ({ localId: localId(), key, state: 'ready', isNew: false })) ?? [],
  )
  const [removedOriginals, setRemovedOriginals] = useState<string[]>([])
  const [newTagName, setNewTagName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  // Signed preview URLs for images already on the post.
  useEffect(() => {
    let cancelled = false
    for (const key of post?.images ?? []) {
      api.imageUrl(key).then(
        (url) => {
          if (!cancelled) setPhotos((ps) => ps.map((p) => (p.key === key && !p.isNew ? { ...p, previewUrl: url } : p)))
        },
        () => {},
      )
    }
    return () => {
      cancelled = true
    }
  }, [api, post])

  // Free local preview URLs when the editor closes.
  const photosRef = useRef(photos)
  useEffect(() => {
    photosRef.current = photos
  }, [photos])
  useEffect(
    () => () => {
      for (const p of photosRef.current) if (p.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(p.previewUrl)
    },
    [],
  )

  const uploading = photos.some((p) => p.state === 'uploading')
  const slotsLeft = MAX_POST_IMAGES - photos.length
  const isPublished = post?.status === 'published'

  const addFiles = async (files: File[]) => {
    const accepted = files.slice(0, slotsLeft)
    if (files.length > accepted.length) {
      setError(`Posts can have up to ${MAX_POST_IMAGES} photos; ${files.length - accepted.length} not added.`)
    }
    const added = accepted.map((file) => ({
      file,
      photo: {
        localId: localId(),
        previewUrl: URL.createObjectURL?.(file),
        state: 'uploading',
        isNew: true,
      } satisfies Photo,
    }))
    setPhotos((ps) => [...ps, ...added.map((a) => a.photo)])

    await Promise.all(
      added.map(async ({ file, photo }) => {
        try {
          const prepared = await prepareImage(file)
          const key = await api.uploadImage(prepared.blob, prepared.extension)
          setPhotos((ps) => ps.map((p) => (p.localId === photo.localId ? { ...p, key, state: 'ready' } : p)))
        } catch (e) {
          const message = e instanceof Error ? e.message : `${file.name} couldn't be uploaded.`
          setPhotos((ps) =>
            ps.map((p) => (p.localId === photo.localId ? { ...p, state: 'error', error: message } : p)),
          )
        }
      }),
    )
  }

  const removePhoto = (photo: Photo) => {
    setPhotos((ps) => ps.filter((p) => p.localId !== photo.localId))
    if (photo.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(photo.previewUrl)
    if (!photo.key) return
    if (photo.isNew) void api.deleteImages([photo.key]).catch(() => {})
    else setRemovedOriginals((r) => [...r, photo.key!])
  }

  const movePhoto = (index: number, delta: -1 | 1) => {
    setPhotos((ps) => {
      const next = [...ps]
      const [moved] = next.splice(index, 1)
      next.splice(index + delta, 0, moved)
      return next
    })
  }

  const toggleTag = (id: string) =>
    setTagIds((ids) => (ids.includes(id) ? ids.filter((t) => t !== id) : [...ids, id]))

  const addTag = async () => {
    const problem = validateTagName(newTagName, tags)
    if (problem) return setError(problem)
    try {
      const tag = await api.createTag(newTagName)
      onTagCreated(tag)
      setTagIds((ids) => [...ids, tag.id])
      setNewTagName('')
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The tag could not be created.')
    }
  }

  const save = async (status: PostStatus) => {
    if (!title.trim()) return setError('Add a title.')
    if (!body.trim()) return setError('Add a description.')
    if (!date) return setError('Pick a date.')
    if (uploading) return setError('Wait for photos to finish uploading.')

    const input: PostInput = {
      title: title.trim(),
      body: body.trim(),
      status,
      publishedAt: fromDateInput(date, post?.publishedAt),
      // Keep only tags that still exist.
      tagIds: tagIds.filter((id) => tags.some((t) => t.id === id)),
      images: photos.filter((p) => p.state === 'ready' && p.key).map((p) => p.key!),
    }

    setSaving(true)
    setError(null)
    try {
      const saved = post ? await api.updatePost(post.id, input) : await api.createPost(input)
      // Only remove images from storage once the post no longer points at them.
      await api.deleteImages(removedOriginals).catch(() => {})
      onSaved(saved)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The post could not be saved.')
      setSaving(false)
    }
  }

  const cancel = () => {
    const orphans = photos.filter((p) => p.isNew && p.key).map((p) => p.key!)
    if (orphans.length > 0) void api.deleteImages(orphans).catch(() => {})
    onCancel()
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void save(post?.status ?? 'draft')
  }

  return (
    <form className="admin-section post-editor" onSubmit={submit} aria-labelledby="editor-heading" noValidate>
      <h2 id="editor-heading">{post ? 'Edit post' : 'New post'}</h2>

      <label htmlFor="post-title">Title</label>
      <input id="post-title" value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} />

      <label htmlFor="post-body">Description</label>
      <textarea id="post-body" rows={6} value={body} onChange={(e) => setBody(e.target.value)} />

      <label htmlFor="post-date">Date shown on the post</label>
      <input id="post-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <p className="admin-hint">Posts are ordered by this date, newest first. Backdate older projects freely.</p>

      <fieldset>
        <legend>Tags</legend>
        {tags.length === 0 && <p className="admin-hint">No tags yet. Add one below.</p>}
        <div className="tag-picker">
          {sortTags(tags).map((t) => (
            <label key={t.id} className="tag-picker__option">
              <input type="checkbox" checked={tagIds.includes(t.id)} onChange={() => toggleTag(t.id)} />
              {t.name}
            </label>
          ))}
        </div>
        <div className="admin-inline-form">
          <label htmlFor="editor-new-tag">New tag</label>
          <input
            id="editor-new-tag"
            value={newTagName}
            onChange={(e) => setNewTagName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void addTag()
              }
            }}
          />
          <button type="button" className="admin-link" onClick={() => void addTag()}>
            Add and select
          </button>
        </div>
      </fieldset>

      <fieldset>
        <legend>
          Photos ({photos.length} of {MAX_POST_IMAGES})
        </legend>
        <p className="admin-hint">
          Large photos are resized automatically. The first photo is shown biggest when a post has three.
        </p>
        <ol className="photo-list" aria-label="Photos">
          {photos.map((p, i) => (
            <li key={p.localId} className={`photo photo--${p.state}`}>
              {p.previewUrl ? (
                <img src={p.previewUrl} alt={`Photo ${i + 1}`} />
              ) : (
                <div className="photo__placeholder" role="img" aria-label={`Photo ${i + 1}`} />
              )}
              <span className="photo__status" role={p.state === 'error' ? 'alert' : undefined}>
                {p.state === 'uploading' ? 'Uploading…' : p.state === 'error' ? p.error : ''}
              </span>
              <span className="photo__actions">
                <button
                  type="button"
                  className="admin-link"
                  aria-label={`Move photo ${i + 1} earlier`}
                  disabled={i === 0}
                  onClick={() => movePhoto(i, -1)}
                >
                  ←
                </button>
                <button
                  type="button"
                  className="admin-link"
                  aria-label={`Move photo ${i + 1} later`}
                  disabled={i === photos.length - 1}
                  onClick={() => movePhoto(i, 1)}
                >
                  →
                </button>
                <button
                  type="button"
                  className="admin-link admin-link--danger"
                  aria-label={`Remove photo ${i + 1}`}
                  onClick={() => removePhoto(p)}
                >
                  Remove
                </button>
              </span>
            </li>
          ))}
        </ol>
        {slotsLeft > 0 && (
          <>
            <label htmlFor="photo-input" className="visually-hidden">
              Add photos
            </label>
            <input
              id="photo-input"
              ref={fileInput}
              type="file"
              accept="image/*"
              multiple
              className="visually-hidden"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? [])
                e.target.value = ''
                void addFiles(files)
              }}
            />
            <button type="button" className="button button--secondary" onClick={() => fileInput.current?.click()}>
              Add photos
            </button>
          </>
        )}
      </fieldset>

      {error && (
        <p role="alert" className="admin-error">
          {error}
        </p>
      )}

      <div className="post-editor__actions">
        {isPublished ? (
          <>
            <button type="button" className="button" disabled={saving || uploading} onClick={() => void save('published')}>
              Save changes
            </button>
            <button type="button" className="admin-link" disabled={saving || uploading} onClick={() => void save('draft')}>
              Unpublish (move to drafts)
            </button>
          </>
        ) : (
          <>
            <button type="button" className="button" disabled={saving || uploading} onClick={() => void save('published')}>
              Publish
            </button>
            <button
              type="button"
              className="button button--secondary"
              disabled={saving || uploading}
              onClick={() => void save('draft')}
            >
              Save draft
            </button>
          </>
        )}
        <button type="button" className="admin-link" onClick={cancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
