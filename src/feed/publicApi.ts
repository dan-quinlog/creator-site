import type { ContactInput } from '../lib/contact'
import type { ReactionCounts } from '../lib/reactions'
import type { Post, Tag } from '../types/post'

export interface FeedPage {
  /** Posts newest first, with `images` already resolved to displayable URLs. */
  items: Post[]
  nextToken: string | null
}

/** Everything the public site needs from the backend. Faked in tests. */
export interface PublicApi {
  fetchFeed(args: { tagId: string | null; nextToken: string | null; limit: number }): Promise<FeedPage>
  listTags(): Promise<Tag[]>
  /** Sets (or with null, removes) the visitor's reaction; resolves to the post's new counts. */
  react(postId: string, emote: string | null): Promise<ReactionCounts>
  /** The visitor's reaction per post id, for posts they've reacted to. */
  myReactions(postIds: string[]): Promise<Record<string, string>>
  /** Sends a contact request. `website` is the honeypot field (empty for real visitors). */
  submitContact(input: ContactInput & { website?: string }): Promise<void>
}
