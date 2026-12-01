/** A project post as displayed in the feed. Mirrors the planned `Post` model. */
export interface Post {
  id: string
  title: string
  body: string
  /** Image URLs, at most 4 are displayed. */
  images: string[]
  /** ISO 8601 timestamp. */
  publishedAt: string
}

export const MAX_POST_IMAGES = 4
