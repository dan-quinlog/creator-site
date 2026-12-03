import type { Tag } from '../types/post'

export type PostStatus = 'draft' | 'published'

/** What the owner edits. `images` are S3 keys under posts/. */
export interface PostInput {
  title: string
  body: string
  status: PostStatus
  /** ISO timestamp shown on the post; also its place in the newest-first order. */
  publishedAt: string
  tagIds: string[]
  images: string[]
}

export interface AdminPost extends PostInput {
  id: string
  reactionCounts: Record<string, number>
}

export interface AlertSettings {
  emailAlertsEnabled: boolean
  alertEmail: string
}

export type ContactStatus = 'new' | 'read' | 'archived'

export interface ContactRequest {
  id: string
  name: string
  email: string
  phone?: string
  message: string
  status: ContactStatus
  submittedAt: string
}

/** Single backend calls. Implemented over Amplify in amplifyBackend.ts, faked in tests. */
export interface OwnerBackend {
  listPostsByStatus(status: PostStatus): Promise<AdminPost[]>
  listPostsWithTag(tagId: string): Promise<AdminPost[]>
  createPost(input: PostInput): Promise<AdminPost>
  updatePost(id: string, input: Partial<PostInput>): Promise<AdminPost>
  deletePostRecord(id: string): Promise<void>
  listReactionVisitorIds(postId: string): Promise<string[]>
  deleteReaction(postId: string, visitorId: string): Promise<void>
  listTags(): Promise<Tag[]>
  createTag(name: string): Promise<Tag>
  renameTag(id: string, name: string): Promise<Tag>
  deleteTagRecord(id: string): Promise<void>
  uploadImage(data: Blob, extension: string): Promise<string>
  deleteImages(keys: string[]): Promise<void>
  imageUrl(key: string): Promise<string>
  listContactRequests(status: ContactStatus): Promise<ContactRequest[]>
  setContactStatus(id: string, status: ContactStatus): Promise<ContactRequest>
  deleteContactRequest(id: string): Promise<void>
  /** Alerts are off with no address until the owner saves settings. */
  getAlertSettings(): Promise<AlertSettings>
  saveAlertSettings(settings: AlertSettings): Promise<AlertSettings>
}

/** What the admin screens use. */
export interface OwnerApi {
  listPosts(status: PostStatus): Promise<AdminPost[]>
  createPost(input: PostInput): Promise<AdminPost>
  updatePost(id: string, input: PostInput): Promise<AdminPost>
  /** Deletes the post, its reactions, and its images. */
  deletePost(post: AdminPost): Promise<void>
  listTags(): Promise<Tag[]>
  createTag(name: string): Promise<Tag>
  renameTag(id: string, name: string): Promise<Tag>
  /** Deletes the tag and removes it from every post that carries it. */
  deleteTag(id: string): Promise<void>
  uploadImage(data: Blob, extension: string): Promise<string>
  deleteImages(keys: string[]): Promise<void>
  imageUrl(key: string): Promise<string>
  /** Requests with one status, newest first. */
  listContactRequests(status: ContactStatus): Promise<ContactRequest[]>
  setContactStatus(id: string, status: ContactStatus): Promise<ContactRequest>
  deleteContactRequest(id: string): Promise<void>
  /** Alerts are off with no address until the owner saves settings. */
  getAlertSettings(): Promise<AlertSettings>
  saveAlertSettings(settings: AlertSettings): Promise<AlertSettings>
}

export function createOwnerApi(backend: OwnerBackend): OwnerApi {
  return {
    listPosts: (status) => backend.listPostsByStatus(status),
    createPost: (input) => backend.createPost(input),
    updatePost: (id, input) => backend.updatePost(id, input),

    async deletePost(post) {
      // Remove the post first so it disappears from the feed even if cleanup partly fails.
      await backend.deletePostRecord(post.id)
      const visitorIds = await backend.listReactionVisitorIds(post.id)
      await Promise.all(visitorIds.map((v) => backend.deleteReaction(post.id, v)))
      if (post.images.length > 0) await backend.deleteImages(post.images)
    },

    listTags: () => backend.listTags(),
    createTag: (name) => backend.createTag(name.trim()),
    renameTag: (id, name) => backend.renameTag(id, name.trim()),

    async deleteTag(id) {
      const posts = await backend.listPostsWithTag(id)
      await Promise.all(posts.map((p) => backend.updatePost(p.id, { tagIds: p.tagIds.filter((t) => t !== id) })))
      await backend.deleteTagRecord(id)
    },

    uploadImage: (data, extension) => backend.uploadImage(data, extension),
    deleteImages: (keys) => (keys.length > 0 ? backend.deleteImages(keys) : Promise.resolve()),
    imageUrl: (key) => backend.imageUrl(key),
    listContactRequests: (status) => backend.listContactRequests(status),
    setContactStatus: (id, status) => backend.setContactStatus(id, status),
    deleteContactRequest: (id) => backend.deleteContactRequest(id),
    getAlertSettings: () => backend.getAlertSettings(),
    saveAlertSettings: (settings) =>
      backend.saveAlertSettings({ ...settings, alertEmail: settings.alertEmail.trim() }),
  }
}

/** Case-insensitive duplicate check for tag names. */
export function isDuplicateTagName(name: string, tags: Tag[], ignoreId?: string): boolean {
  const wanted = name.trim().toLocaleLowerCase()
  return tags.some((t) => t.id !== ignoreId && t.name.trim().toLocaleLowerCase() === wanted)
}
