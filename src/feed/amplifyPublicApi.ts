import { generateClient } from 'aws-amplify/data'
import { getUrl } from 'aws-amplify/storage'
import type { Schema } from '../../amplify/data/resource'
import type { ReactionCounts } from '../lib/reactions'
import type { Post } from '../types/post'
import type { PublicApi } from './publicApi'

/** Signed image URLs last an hour; pages loaded later get fresh ones. */
const IMAGE_URL_TTL_SECONDS = 3600

function parseJson<T>(value: unknown, fallback: T): T {
  if (value == null) return fallback
  if (typeof value !== 'string') return value as T
  try {
    return JSON.parse(value) as T
  } catch {
    return fallback
  }
}

function unwrap<T>(result: { data?: T | null; errors?: { message: string }[] }, action: string): T {
  if (result.errors?.length) throw new Error(`${action} failed: ${result.errors[0].message}`)
  if (result.data == null) throw new Error(`${action} failed: no data returned`)
  return result.data
}

async function signedUrl(key: string): Promise<string | null> {
  try {
    const { url } = await getUrl({ path: key, options: { expiresIn: IMAGE_URL_TTL_SECONDS } })
    return url.toString()
  } catch {
    return null
  }
}

/**
 * Visitor-facing API. Every call uses identity pool auth, so guests and a signed-in owner are both
 * identified by their identity id (which is what reactions are keyed on).
 */
export function createAmplifyPublicApi(): PublicApi {
  const client = generateClient<Schema>({ authMode: 'identityPool' })

  return {
    async fetchFeed({ tagId, nextToken, limit }) {
      const page = unwrap(await client.queries.publicFeed({ tagId, nextToken, limit }), 'Loading projects')
      const items = await Promise.all(
        page.items.map(async (p): Promise<Post> => {
          const keys = (p.images ?? []).filter((k): k is string => Boolean(k))
          const urls = await Promise.all(keys.map(signedUrl))
          return {
            id: p.id,
            title: p.title,
            body: p.body,
            publishedAt: p.publishedAt,
            images: urls.filter((u): u is string => u !== null),
            tagIds: (p.tagIds ?? []).filter((t): t is string => Boolean(t)),
            reactionCounts: parseJson<ReactionCounts>(p.reactionCounts, {}),
          }
        }),
      )
      return { items, nextToken: page.nextToken ?? null }
    },

    async listTags() {
      const tags: { id: string; name: string }[] = []
      let nextToken: string | null | undefined
      do {
        const page = await client.models.Tag.list({ limit: 500, nextToken })
        tags.push(...unwrap(page, 'Loading tags').map((t) => ({ id: t.id, name: t.name })))
        nextToken = page.nextToken
      } while (nextToken)
      return tags
    },

    async react(postId, emote) {
      const result = unwrap(await client.mutations.react({ postId, emote }), 'Saving your reaction')
      return parseJson<ReactionCounts>(result.reactionCounts, {})
    },

    async myReactions(postIds) {
      if (postIds.length === 0) return {}
      const result = unwrap(await client.queries.myReactions({ postIds }), 'Loading your reactions')
      return Object.fromEntries(result.map((r) => [r.postId, r.emote]))
    },

    async submitContact({ name, email, phone, message, website }) {
      unwrap(
        await client.mutations.submitContact({ name, email, phone: phone ?? null, message, website: website ?? null }),
        'Sending your message',
      )
    },
  }
}
