import type { ReactionEmote } from '../config/business'
import type { Post } from '../types/post'
import { PostCard } from './PostCard'

interface FeedProps {
  posts: Post[]
  emotes: ReactionEmote[]
  /** The visitor's reaction per post id. */
  myReactions: Record<string, string | null>
  onReact: (postId: string, emoteId: string | null) => void
}

export function Feed({ posts, emotes, myReactions, onReact }: FeedProps) {
  return (
    <main className="feed" aria-labelledby="feed-heading">
      <h2 id="feed-heading" className="visually-hidden">
        Projects
      </h2>
      {posts.length === 0 ? (
        <p className="feed__empty card">No projects posted yet. Check back soon!</p>
      ) : (
        posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            emotes={emotes}
            myReaction={myReactions[post.id] ?? null}
            onReact={onReact}
          />
        ))
      )}
    </main>
  )
}
