import type { ReactionEmote } from '../config/business'
import type { Post, Tag } from '../types/post'
import { ImageGallery } from './ImageGallery'
import { ReactionBar } from './ReactionBar'
import './PostCard.css'
import './TagFilter.css'

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' })

interface PostCardProps {
  post: Post
  /** This post's tags, already resolved and stripped of deleted ones. */
  tags: Tag[]
  selectedTagId: string | null
  onSelectTag: (tagId: string) => void
  emotes: ReactionEmote[]
  myReaction: string | null
  onReact: (postId: string, emoteId: string | null) => void
}

export function PostCard({ post, tags, selectedTagId, onSelectTag, emotes, myReaction, onReact }: PostCardProps) {
  const headingId = `post-${post.id}-title`

  // Title, date, description, and tags: shown on the card and beside the photo viewer.
  const details = (idForHeading: string, Heading: 'h2' | 'h3') => (
    <>
      <div className="post__header">
        <Heading id={idForHeading}>{post.title}</Heading>
        <time dateTime={post.publishedAt}>{dateFormat.format(new Date(post.publishedAt))}</time>
      </div>
      <p className="post__body">{post.body}</p>
      {tags.length > 0 && (
        <ul className="post__tags" aria-label="Tags">
          {tags.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                className="tag-chip"
                aria-pressed={t.id === selectedTagId}
                title={`Show projects tagged ${t.name}`}
                onClick={() => onSelectTag(t.id)}
              >
                {t.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )

  const reactions =
    emotes.length > 0 ? (
      <ReactionBar
        emotes={emotes}
        counts={post.reactionCounts}
        myReaction={myReaction}
        onReact={(emoteId) => onReact(post.id, emoteId)}
        postTitle={post.title}
      />
    ) : null

  return (
    <article className="post card" aria-labelledby={headingId}>
      {details(headingId, 'h3')}
      <ImageGallery
        images={post.images}
        title={post.title}
        details={
          <>
            {details(`${headingId}-viewer`, 'h2')}
            {reactions}
          </>
        }
      />
      {reactions}
    </article>
  )
}
