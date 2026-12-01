import type { Post } from '../types/post'
import { PostCard } from './PostCard'

export function Feed({ posts }: { posts: Post[] }) {
  return (
    <main className="feed" aria-labelledby="feed-heading">
      <h2 id="feed-heading" className="visually-hidden">
        Projects
      </h2>
      {posts.length === 0 ? (
        <p className="feed__empty card">No projects posted yet. Check back soon!</p>
      ) : (
        posts.map((post) => <PostCard key={post.id} post={post} />)
      )}
    </main>
  )
}
