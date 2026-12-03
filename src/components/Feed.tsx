import type { Ref } from 'react'
import type { ReactionEmote } from '../config/business'
import type { FeedStatus } from '../feed/useFeed'
import { resolveTags } from '../lib/tags'
import type { Post, Tag } from '../types/post'
import { LoadMore } from './LoadMore'
import { PostCard } from './PostCard'
import { TagFilter } from './TagFilter'

interface FeedProps {
  /** Posts to show, already filtered and newest first. */
  posts: Post[]
  tags: Tag[]
  selectedTagId: string | null
  onSelectTag: (tagId: string | null) => void
  emotes: ReactionEmote[]
  /** The visitor's reaction per post id. */
  myReactions: Record<string, string | null>
  onReact: (postId: string, emoteId: string | null) => void
  /** Paging state; omit for a fixed list. */
  status?: FeedStatus
  onLoadMore?: () => void
  /** A transient message, e.g. a reaction that failed to save. */
  notice?: string | null
  ref?: Ref<HTMLElement>
}

export function Feed({
  posts,
  tags,
  selectedTagId,
  onSelectTag,
  emotes,
  myReactions,
  onReact,
  status = 'done',
  onLoadMore = () => {},
  notice,
  ref,
}: FeedProps) {
  const selectedTag = tags.find((t) => t.id === selectedTagId)
  const showEmpty = posts.length === 0 && status === 'done'
  return (
    <main ref={ref} className="feed" aria-labelledby="feed-heading">
      <h2 id="feed-heading" className="visually-hidden">
        {selectedTag ? `Projects tagged ${selectedTag.name}` : 'Projects'}
      </h2>
      {tags.length > 0 && <TagFilter tags={tags} selectedTagId={selectedTagId} onSelect={onSelectTag} />}
      {notice && (
        <p role="alert" className="feed__notice">
          {notice}
        </p>
      )}
      {showEmpty && (
        <p className="feed__empty card">
          {selectedTag ? `No projects tagged ${selectedTag.name} yet.` : 'No projects posted yet. Check back soon!'}
        </p>
      )}
      {posts.map((post) => (
        <PostCard
          key={post.id}
          post={post}
          tags={resolveTags(post.tagIds, tags)}
          selectedTagId={selectedTagId}
          onSelectTag={onSelectTag}
          emotes={emotes}
          myReaction={myReactions[post.id] ?? null}
          onReact={onReact}
        />
      ))}
      <LoadMore status={status} hasPosts={posts.length > 0} onLoadMore={onLoadMore} />
    </main>
  )
}
