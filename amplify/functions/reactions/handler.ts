import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb'
import type { AppSyncIdentityIAM, AppSyncResolverEvent } from 'aws-lambda'
import { business } from '../../../src/config/business'
import { createDynamoStore } from './dynamoStore'
import { myReactions, react } from './logic'

const allowedEmotes = new Set(business.reactions.map((r) => r.id))

const store = createDynamoStore(DynamoDBDocumentClient.from(new DynamoDBClient({})), {
  post: process.env.POST_TABLE_NAME!,
  reaction: process.env.POST_REACTION_TABLE_NAME!,
})

type Args = { postId?: string; emote?: string | null; postIds?: string[] }

export const handler = async (event: AppSyncResolverEvent<Args>) => {
  // Guests and signed-in callers both come through the identity pool (IAM auth).
  const visitorId = (event.identity as AppSyncIdentityIAM | null)?.cognitoIdentityId
  if (!visitorId) throw new Error('Unauthorized: missing identity')

  switch (event.info.fieldName) {
    case 'react': {
      const result = await react(store, allowedEmotes, visitorId, event.arguments.postId ?? '', event.arguments.emote)
      return { ...result, reactionCounts: JSON.stringify(result.reactionCounts) }
    }
    case 'myReactions':
      return myReactions(store, visitorId, event.arguments.postIds ?? [])
    default:
      throw new Error(`Unsupported field: ${event.info.fieldName}`)
  }
}
