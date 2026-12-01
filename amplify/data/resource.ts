import { type ClientSchema, a, defineData } from '@aws-amplify/backend'
import { publicFeed } from '../functions/publicFeed/resource'
import { reactions } from '../functions/reactions/resource'

/*
 * Access patterns
 * ---------------
 * Post
 *  1. Public: list published posts newest first, paged      -> publicFeed (Lambda querying GSI byStatus,
 *     status = published, publishedAt DESC). Returns PublicPost only, so drafts and internal fields
 *     never reach visitors. (A Lambda, because custom JS resolvers can't use identity pool auth.)
 *  2. Owner: list posts of one status newest first, paged     -> listPostsByStatus (GSI byStatus)
 *  3. Owner: get / create / update / delete by id             -> model CRUD (Owner group only)
 *  Owner sets publishedAt, which is the date shown on the post (lets them backdate past projects).
 *  reactionCounts is read-only to every client; only the reactions Lambda writes it.
 *
 * PostReaction (PK postId, SK visitorId = Cognito identity id)
 *  4. Visitor: set / switch / remove my reaction              -> react mutation (Lambda: one
 *     TransactWriteItems updates the PostReaction and Post.reactionCounts together)
 *  5. Visitor: my reactions for the posts on screen           -> myReactions query (Lambda BatchGetItem)
 *  6. Owner deletes a post: delete its reactions              -> query by postId (phase 5)
 *  No direct client writes. Owner may read.
 *
 * ContactRequest
 *  7. Visitor: submit a request                               -> submitContact mutation (phase 4)
 *  8. Owner: list by status newest first, paged               -> listContactRequestsByStatus (GSI byStatus,
 *     submittedAt DESC)
 *  9. Owner: update status / delete                           -> model CRUD (Owner group only)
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

  PostReaction: a
    .model({
      postId: a.id().required(),
      visitorId: a.string().required(),
      emote: a.string().required(),
    })
    .identifier(['postId', 'visitorId'])
    .authorization((allow) => [allow.group('Owner').to(['read'])]),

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

  /** The public view of a post. */
  PublicPost: a.customType({
    id: a.id().required(),
    title: a.string().required(),
    body: a.string().required(),
    images: a.string().required().array(),
    publishedAt: a.datetime().required(),
    reactionCounts: a.json(),
  }),

  PublicPostPage: a.customType({
    items: a.ref('PublicPost').required().array().required(),
    nextToken: a.string(),
  }),

  publicFeed: a
    .query()
    .arguments({ limit: a.integer(), nextToken: a.string() })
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
