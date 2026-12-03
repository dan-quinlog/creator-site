import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient, QueryCommand } from '@aws-sdk/lib-dynamodb'
import type { AppSyncResolverEvent } from 'aws-lambda'
import { type FeedKey, type FeedQuery, getFeed } from './feed'

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}))
const tableName = process.env.POST_TABLE_NAME!

const queryPublished: FeedQuery = async (limit, startKey, tagId) => {
  const result = await doc.send(
    new QueryCommand({
      TableName: tableName,
      IndexName: 'byStatus',
      KeyConditionExpression: '#status = :published',
      ...(tagId ? { FilterExpression: 'contains(tagIds, :tagId)' } : {}),
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: { ':published': 'published', ...(tagId ? { ':tagId': tagId } : {}) },
      ScanIndexForward: false,
      Limit: limit,
      ExclusiveStartKey: startKey,
    }),
  )
  return {
    items: result.Items ?? [],
    lastKey: result.LastEvaluatedKey as FeedKey | undefined,
  }
}

type Args = { limit?: number | null; nextToken?: string | null; tagId?: string | null }

// AWSJSON fields (reactionCounts) are returned as plain objects; AppSync serializes them.
export const handler = async (event: AppSyncResolverEvent<Args>) => getFeed(queryPublished, event.arguments)
