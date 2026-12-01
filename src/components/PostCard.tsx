import type { Post } from '../types/post'
import { ImageGallery } from './ImageGallery'
import './PostCard.css'

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' })

export function PostCard({ post }: { post: Post }) {
  const headingId = `post-${post.id}-title`
  return (
    <article className="post card" aria-labelledby={headingId}>
      <div className="post__header">
        <h3 id={headingId}>{post.title}</h3>
        <time dateTime={post.publishedAt}>{dateFormat.format(new Date(post.publishedAt))}</time>
      </div>
      <p className="post__body">{post.body}</p>
      <ImageGallery images={post.images} title={post.title} />
    </article>
  )
}
