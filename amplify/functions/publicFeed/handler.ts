import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient, QueryCommand } from '@aws-sdk/lib-dynamodb'
import type { AppSyncResolverEvent } from 'aws-lambda'
import { type FeedKey, type FeedQuery, getFeed } from './feed'

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}))
const tableName = process.env.POST_TABLE_NAME!

const queryPublished: FeedQuery = async (limit, startKey) => {
  const result = await doc.send(
    new QueryCommand({
      TableName: tableName,
      IndexName: 'byStatus',
      KeyConditionExpression: '#status = :published',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: { ':published': 'published' },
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

type Args = { limit?: number | null; nextToken?: string | null }

export const handler = async (event: AppSyncResolverEvent<Args>) => {
  const page = await getFeed(queryPublished, event.arguments)
  return {
    nextToken: page.nextToken,
    // AWSJSON fields are returned as JSON strings.
    items: page.items.map((p) => ({ ...p, reactionCounts: JSON.stringify(p.reactionCounts) })),
  }
}
