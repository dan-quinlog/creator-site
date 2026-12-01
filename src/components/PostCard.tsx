import type { ReactionEmote } from '../config/business'
import type { Post } from '../types/post'
import { ImageGallery } from './ImageGallery'
import { ReactionBar } from './ReactionBar'
import './PostCard.css'

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' })

interface PostCardProps {
  post: Post
  emotes: ReactionEmote[]
  myReaction: string | null
  onReact: (postId: string, emoteId: string | null) => void
}

export function PostCard({ post, emotes, myReaction, onReact }: PostCardProps) {
  const headingId = `post-${post.id}-title`
  return (
    <article className="post card" aria-labelledby={headingId}>
      <div className="post__header">
        <h3 id={headingId}>{post.title}</h3>
        <time dateTime={post.publishedAt}>{dateFormat.format(new Date(post.publishedAt))}</time>
      </div>
      <p className="post__body">{post.body}</p>
      <ImageGallery images={post.images} title={post.title} />
      {emotes.length > 0 && (
        <ReactionBar
          emotes={emotes}
          counts={post.reactionCounts}
          myReaction={myReaction}
          onReact={(emoteId) => onReact(post.id, emoteId)}
          postTitle={post.title}
        />
      )}
    </article>
  )
}
