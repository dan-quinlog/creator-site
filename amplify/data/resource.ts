import { type ClientSchema, a, defineData } from '@aws-amplify/backend'
import { publicFeed } from '../functions/publicFeed/resource'
import { reactions } from '../functions/reactions/resource'
import { submitContact } from '../functions/submitContact/resource'

/*
 * Access patterns
 * ---------------
 * Post
 *  1. Public: list published posts newest first, paged,     -> publicFeed (Lambda querying GSI byStatus,
 *     optionally only those with one tag                        status = published, publishedAt DESC,
 *                                                               FilterExpression contains(tagIds, :tagId)).
 *     Returns PublicPost only, so drafts and internal fields never reach visitors. (A Lambda, because
 *     custom JS resolvers can't use identity pool auth.) Filtering reads extra items, which is fine at
 *     small-business scale (hundreds to a few thousand posts); past that, add a PostTag index table.
 *  2. Owner: list posts of one status newest first, paged     -> listPostsByStatus (GSI byStatus)
 *  3. Owner: get / create / update / delete by id             -> model CRUD (Owner group only)
 *  Owner sets publishedAt, which is the date shown on the post (lets them backdate past projects).
 *  reactionCounts is read-only to every client; only the reactions Lambda writes it.
 *
 * Tag
 *  10. Public: list all tags (for the feed selector and post chips) -> model list (guest read)
 *  11. Owner: create / rename / delete tags                      -> model CRUD (Owner group only)
 *  Posts reference tags by id in Post.tagIds. Deleting a tag leaves stale ids on posts; the UI
 *  ignores ids that aren't in the tag list (owner tools strip them on delete).
 *  12. Owner deletes a tag: find posts carrying it            -> Post list, filter tagIds contains (scan;
 *      fine at small-business scale), then update each
 *
 * PostReaction (PK postId, SK visitorId = Cognito identity id)
 *  4. Visitor: set / switch / remove my reaction              -> react mutation (Lambda: one
 *     TransactWriteItems updates the PostReaction and Post.reactionCounts together)
 *  5. Visitor: my reactions for the posts on screen           -> myReactions query (Lambda BatchGetItem)
 *  6. Owner deletes a post: delete its reactions              -> list by postId (partition) + delete
 *  No visitor writes. Owner may read and delete (for post cleanup).
 *
 * ContactRequest
 *  7. Visitor: submit a request                               -> submitContact mutation (Lambda: validates
 *     with src/lib/contact.ts, drops honeypot hits, forces status = new, PutItem only)
 *  8. Owner: list by status newest first, paged               -> listContactRequestsByStatus (GSI byStatus,
 *     submittedAt DESC)
 *  9. Owner: update status / delete                           -> model CRUD (Owner group only)
 *  New requests stream to the contactAlert Lambda (INSERT events only), which emails the owner.
 *
 * SiteSettings (single record, id = "SITE")
 *  13. Owner: get / create / update alert settings             -> model get/create/update (Owner only)
 *  14. contactAlert Lambda: read settings by id                -> GetItem (IAM, GetItem only)
 */
const schema = a.schema({
  PostStatus: a.enum(['draft', 'published']),
  ContactStatus: a.enum(['new', 'read', 'archived']),

  Post: a
    .model({
      title: a.string().required(),
      body: a.string().required(),
      /** S3 keys under posts/, at most 4 (enforced in the UI). */
      images: a.string().required().array(),
      status: a.ref('PostStatus').required(),
      publishedAt: a.datetime().required(),
      /** Ids of Tag records. */
      tagIds: a.id().required().array(),
      /**
       * Emote id -> count. Written only by the reactions Lambda. Owner gets read + delete:
       * a field without delete would block deleting the whole post.
       */
      reactionCounts: a.json().authorization((allow) => [allow.group('Owner').to(['read', 'delete'])]),
    })
    .secondaryIndexes((index) => [
      index('status').sortKeys(['publishedAt']).name('byStatus').queryField('listPostsByStatus'),
    ])
    .authorization((allow) => [allow.group('Owner')]),

  Tag: a
    .model({
      name: a.string().required(),
    })
    .authorization((allow) => [
      allow.guest().to(['read']),
      allow.authenticated('identityPool').to(['read']),
      allow.group('Owner'),
    ]),

  PostReaction: a
    .model({
      postId: a.id().required(),
      visitorId: a.string().required(),
      emote: a.string().required(),
    })
    .identifier(['postId', 'visitorId'])
    .authorization((allow) => [allow.group('Owner').to(['read', 'delete'])]),

  ContactRequest: a
    .model({
      name: a.string().required(),
      email: a.email().required(),
      phone: a.string(),
      message: a.string().required(),
      status: a.ref('ContactStatus').required(),
      submittedAt: a.datetime().required(),
    })
    .secondaryIndexes((index) => [
      index('status')
        .sortKeys(['submittedAt'])
        .name('byStatus')
        .queryField('listContactRequestsByStatus'),
    ])
    .authorization((allow) => [allow.group('Owner')]),

  SiteSettings: a
    .model({
      emailAlertsEnabled: a.boolean().required(),
      alertEmail: a.email(),
    })
    .authorization((allow) => [allow.group('Owner')]),

  /** The public view of a post. */
  PublicPost: a.customType({
    id: a.id().required(),
    title: a.string().required(),
    body: a.string().required(),
    images: a.string().required().array(),
    publishedAt: a.datetime().required(),
    tagIds: a.id().required().array(),
    reactionCounts: a.json(),
  }),

  PublicPostPage: a.customType({
    items: a.ref('PublicPost').required().array().required(),
    nextToken: a.string(),
  }),

  publicFeed: a
    .query()
    .arguments({ limit: a.integer(), nextToken: a.string(), tagId: a.id() })
    .returns(a.ref('PublicPostPage'))
    .authorization((allow) => [allow.guest(), allow.authenticated('identityPool')])
    .handler(a.handler.function(publicFeed)),

  ReactResult: a.customType({
    postId: a.id().required(),
    emote: a.string(),
    reactionCounts: a.json().required(),
  }),

  MyReaction: a.customType({
    postId: a.id().required(),
    emote: a.string().required(),
  }),

  react: a
    .mutation()
    .arguments({ postId: a.id().required(), emote: a.string() })
    .returns(a.ref('ReactResult'))
    .authorization((allow) => [allow.guest(), allow.authenticated('identityPool')])
    .handler(a.handler.function(reactions)),

  SubmitContactResult: a.customType({
    ok: a.boolean().required(),
  }),

  submitContact: a
    .mutation()
    .arguments({
      name: a.string().required(),
      email: a.string().required(),
      phone: a.string(),
      message: a.string().required(),
      /** Honeypot: hidden from people; bots that fill it in are dropped. */
      website: a.string(),
    })
    .returns(a.ref('SubmitContactResult'))
    .authorization((allow) => [allow.guest(), allow.authenticated('identityPool')])
    .handler(a.handler.function(submitContact)),

  myReactions: a
    .query()
    .arguments({ postIds: a.id().required().array().required() })
    .returns(a.ref('MyReaction').required().array().required())
    .authorization((allow) => [allow.guest(), allow.authenticated('identityPool')])
    .handler(a.handler.function(reactions)),
})

export type Schema = ClientSchema<typeof schema>

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
})
