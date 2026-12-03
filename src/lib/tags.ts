import type { Post, Tag } from '../types/post'

/** Posts with the given tag, keeping their order (newest first). No tag means all posts. */
export function filterByTag(posts: Post[], tagId: string | null): Post[] {
  return tagId ? posts.filter((p) => p.tagIds.includes(tagId)) : posts
}

/** The tags a post references, in the post's order, skipping ids of deleted tags. */
export function resolveTags(tagIds: string[], tags: Tag[]): Tag[] {
  const byId = new Map(tags.map((t) => [t.id, t]))
  return tagIds.flatMap((id) => {
    const tag = byId.get(id)
    return tag ? [tag] : []
  })
}

/** Tags sorted for display in the selector. */
export function sortTags(tags: Tag[]): Tag[] {
  return [...tags].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
}
