import type { Ref } from 'react'
import { Feed } from '../components/Feed'
import type { ReactionEmote } from '../config/business'
import type { Tag } from '../types/post'
import type { PublicApi } from './publicApi'
import { useFeed } from './useFeed'

interface LiveFeedProps {
  api: PublicApi
  tagId: string | null
  tags: Tag[]
  emotes: ReactionEmote[]
  onSelectTag: (tagId: string | null) => void
  ref?: Ref<HTMLElement>
}

/** The feed backed by the API. Render with `key={tagId}` so each tag gets a fresh feed. */
export function LiveFeed({ api, tagId, tags, emotes, onSelectTag, ref }: LiveFeedProps) {
  const feed = useFeed(api, tagId)
  return (
    <Feed
      ref={ref}
      posts={feed.posts}
      tags={tags}
      selectedTagId={tagId}
      onSelectTag={onSelectTag}
      emotes={emotes}
      myReactions={feed.myReactions}
      onReact={feed.react}
      status={feed.status}
      onLoadMore={feed.loadMore}
      notice={feed.notice}
    />
  )
}
