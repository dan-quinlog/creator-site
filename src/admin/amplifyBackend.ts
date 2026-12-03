import { generateClient } from 'aws-amplify/data'
import { getUrl, remove, uploadData } from 'aws-amplify/storage'
import type { Schema } from '../../amplify/data/resource'
import type { Tag } from '../types/post'
import type { AdminPost, AlertSettings, ContactRequest, ContactStatus, OwnerBackend, PostInput, PostStatus } from './api'

type PostRecord = Schema['Post']['type']
type ContactRecord = Schema['ContactRequest']['type']

/** The single SiteSettings record; the alert Lambda reads it by this id. */
const SETTINGS_ID = 'SITE'

function toContactRequest(r: ContactRecord): ContactRequest {
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    ...(r.phone ? { phone: r.phone } : {}),
    message: r.message,
    status: (r.status ?? 'new') as ContactStatus,
    submittedAt: r.submittedAt,
  }
}

/** Throws the first GraphQL error, if any, so callers see a real failure. */
function unwrap<T>(result: { data: T | null; errors?: { message: string }[] }, action: string): T {
  if (result.errors?.length) throw new Error(`${action} failed: ${result.errors[0].message}`)
  if (result.data == null) throw new Error(`${action} failed: no data returned`)
  return result.data
}

function parseCounts(value: unknown): Record<string, number> {
  if (value == null) return {}
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as Record<string, number>
    } catch {
      return {}
    }
  }
  return value as Record<string, number>
}

function toAdminPost(p: PostRecord): AdminPost {
  return {
    id: p.id,
    title: p.title,
    body: p.body,
    status: (p.status ?? 'draft') as PostStatus,
    publishedAt: p.publishedAt,
    tagIds: (p.tagIds ?? []).filter((t): t is string => Boolean(t)),
    images: (p.images ?? []).filter((k): k is string => Boolean(k)),
    reactionCounts: parseCounts(p.reactionCounts),
  }
}

/** The owner's view of the backend. Every call runs as the signed-in Owner (user pool auth). */
export function createAmplifyBackend(): OwnerBackend {
  const client = generateClient<Schema>({ authMode: 'userPool' })

  async function collect<T>(
    fetchPage: (nextToken?: string | null) => Promise<{ data: T[]; nextToken?: string | null; errors?: { message: string }[] }>,
    action: string,
  ): Promise<T[]> {
    const all: T[] = []
    let nextToken: string | null | undefined
    do {
      const page = await fetchPage(nextToken)
      all.push(...unwrap(page, action))
      nextToken = page.nextToken
    } while (nextToken)
    return all
  }

  return {
    async listPostsByStatus(status) {
      const posts = await collect(
        (nextToken) => client.models.Post.listPostsByStatus({ status }, { sortDirection: 'DESC', limit: 100, nextToken }),
        'Loading posts',
      )
      return posts.map(toAdminPost)
    },

    async listPostsWithTag(tagId) {
      const posts = await collect(
        (nextToken) => client.models.Post.list({ filter: { tagIds: { contains: tagId } }, limit: 500, nextToken }),
        'Finding tagged posts',
      )
      return posts.map(toAdminPost)
    },

    async createPost(input: PostInput) {
      return toAdminPost(unwrap(await client.models.Post.create(input), 'Creating the post'))
    },

    async updatePost(id, input) {
      return toAdminPost(unwrap(await client.models.Post.update({ id, ...input }), 'Saving the post'))
    },

    async deletePostRecord(id) {
      unwrap(await client.models.Post.delete({ id }), 'Deleting the post')
    },

    async listReactionVisitorIds(postId) {
      const reactions = await collect(
        (nextToken) => client.models.PostReaction.list({ postId, limit: 500, nextToken }),
        'Finding reactions',
      )
      return reactions.map((r) => r.visitorId)
    },

    async deleteReaction(postId, visitorId) {
      unwrap(await client.models.PostReaction.delete({ postId, visitorId }), 'Deleting a reaction')
    },

    async listTags() {
      const tags = await collect((nextToken) => client.models.Tag.list({ limit: 500, nextToken }), 'Loading tags')
      return tags.map((t): Tag => ({ id: t.id, name: t.name }))
    },

    async createTag(name) {
      const t = unwrap(await client.models.Tag.create({ name }), 'Creating the tag')
      return { id: t.id, name: t.name }
    },

    async renameTag(id, name) {
      const t = unwrap(await client.models.Tag.update({ id, name }), 'Renaming the tag')
      return { id: t.id, name: t.name }
    },

    async deleteTagRecord(id) {
      unwrap(await client.models.Tag.delete({ id }), 'Deleting the tag')
    },

    async uploadImage(data, extension) {
      const path = `posts/${crypto.randomUUID()}.${extension}`
      await uploadData({ path, data, options: { contentType: data.type } }).result
      return path
    },

    async deleteImages(keys) {
      await Promise.all(keys.map((path) => remove({ path })))
    },

    async imageUrl(key) {
      const { url } = await getUrl({ path: key, options: { expiresIn: 3600 } })
      return url.toString()
    },

    async listContactRequests(status) {
      const requests = await collect(
        (nextToken) =>
          client.models.ContactRequest.listContactRequestsByStatus({ status }, { sortDirection: 'DESC', limit: 100, nextToken }),
        'Loading messages',
      )
      return requests.map(toContactRequest)
    },

    async setContactStatus(id, status) {
      return toContactRequest(unwrap(await client.models.ContactRequest.update({ id, status }), 'Updating the message'))
    },

    async deleteContactRequest(id) {
      unwrap(await client.models.ContactRequest.delete({ id }), 'Deleting the message')
    },

    async getAlertSettings() {
      const { data, errors } = await client.models.SiteSettings.get({ id: SETTINGS_ID })
      if (errors?.length) throw new Error(`Loading settings failed: ${errors[0].message}`)
      return { emailAlertsEnabled: data?.emailAlertsEnabled ?? false, alertEmail: data?.alertEmail ?? '' }
    },

    async saveAlertSettings(settings) {
      const input = { id: SETTINGS_ID, emailAlertsEnabled: settings.emailAlertsEnabled, alertEmail: settings.alertEmail || null }
      const existing = await client.models.SiteSettings.get({ id: SETTINGS_ID })
      const saved = unwrap(
        existing.data ? await client.models.SiteSettings.update(input) : await client.models.SiteSettings.create(input),
        'Saving settings',
      )
      return { emailAlertsEnabled: saved.emailAlertsEnabled, alertEmail: saved.alertEmail ?? '' } satisfies AlertSettings
    },
  }
}
