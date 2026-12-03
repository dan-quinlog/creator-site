/** A project post as displayed in the feed. Mirrors the planned `Post` model. */
export interface Post {
  id: string
  title: string
  body: string
  /** Image URLs, at most 4 are displayed. */
  images: string[]
  /** ISO 8601 timestamp. */
  publishedAt: string
  /** Ids of the tags on this post. Unknown ids (deleted tags) are ignored. */
  tagIds: string[]
  /** Reaction totals keyed by emote id. Missing ids mean zero. */
  reactionCounts: Record<string, number>
}

export const MAX_POST_IMAGES = 4

/** A label the owner creates and attaches to posts: a project type, a project, a series, etc. */
export interface Tag {
  id: string
  name: string
}
