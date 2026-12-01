import { TransactionCanceledException } from '@aws-sdk/client-dynamodb'
import {
  BatchGetCommand,
  type BatchGetCommandOutput,
  type DynamoDBDocumentClient,
  GetCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb'
import { ConflictError, NotFoundError, type ReactionCounts, type ReactionStore } from './logic'

interface Tables {
  post: string
  reaction: string
}

const isConditionalFailure = (error: unknown) =>
  error instanceof Error && error.name === 'ConditionalCheckFailedException'

export function createDynamoStore(doc: DynamoDBDocumentClient, tables: Tables): ReactionStore {
  return {
    async getReaction(postId, visitorId) {
      const { Item } = await doc.send(
        new GetCommand({ TableName: tables.reaction, Key: { postId, visitorId }, ConsistentRead: true }),
      )
      return (Item?.emote as string | undefined) ?? null
    },

    async getCounts(postId) {
      const { Item } = await doc.send(
        new GetCommand({
          TableName: tables.post,
          Key: { id: postId },
          ConsistentRead: true,
          ProjectionExpression: '#status, reactionCounts',
          ExpressionAttributeNames: { '#status': 'status' },
        }),
      )
      if (!Item || Item.status !== 'published') return null
      return (Item.reactionCounts as ReactionCounts | undefined) ?? {}
    },

    async switchReaction(postId, visitorId, previous, next) {
      // Nested ADDs need the map to exist. This is idempotent, so it runs outside the transaction.
      try {
        await doc.send(
          new UpdateCommand({
            TableName: tables.post,
            Key: { id: postId },
            UpdateExpression: 'SET reactionCounts = if_not_exists(reactionCounts, :empty)',
            ConditionExpression: 'attribute_exists(id) AND #status = :published',
            ExpressionAttributeNames: { '#status': 'status' },
            ExpressionAttributeValues: { ':empty': {}, ':published': 'published' },
          }),
        )
      } catch (error) {
        if (isConditionalFailure(error)) throw new NotFoundError()
        throw error
      }

      const now = new Date().toISOString()
      const reactionKey = { postId, visitorId }
      const reactionCondition = previous
        ? { ConditionExpression: 'emote = :previous', ExpressionAttributeValues: { ':previous': previous } }
        : { ConditionExpression: 'attribute_not_exists(postId)' }

      const reactionOp = next
        ? {
            Put: {
              TableName: tables.reaction,
              Item: {
                ...reactionKey,
                emote: next,
                __typename: 'PostReaction',
                createdAt: now,
                updatedAt: now,
              },
              ...reactionCondition,
            },
          }
        : { Delete: { TableName: tables.reaction, Key: reactionKey, ...reactionCondition } }

      const adds: string[] = []
      const names: Record<string, string> = { '#status': 'status' }
      const values: Record<string, unknown> = { ':published': 'published' }
      if (next) {
        adds.push('reactionCounts.#next :one')
        names['#next'] = next
        values[':one'] = 1
      }
      if (previous) {
        adds.push('reactionCounts.#previous :minusOne')
        names['#previous'] = previous
        values[':minusOne'] = -1
      }

      try {
        await doc.send(
          new TransactWriteCommand({
            TransactItems: [
              reactionOp,
              {
                Update: {
                  TableName: tables.post,
                  Key: { id: postId },
                  UpdateExpression: `ADD ${adds.join(', ')}`,
                  ConditionExpression: '#status = :published',
                  ExpressionAttributeNames: names,
                  ExpressionAttributeValues: values,
                },
              },
            ],
          }),
        )
      } catch (error) {
        if (error instanceof TransactionCanceledException) {
          const [reactionReason, postReason] = error.CancellationReasons ?? []
          if (postReason?.Code === 'ConditionalCheckFailed') throw new NotFoundError()
          if (reactionReason?.Code === 'ConditionalCheckFailed') throw new ConflictError()
          if (error.CancellationReasons?.some((r) => r.Code === 'TransactionConflict')) throw new ConflictError()
        }
        throw error
      }
    },

    async getReactions(visitorId, postIds) {
      const results: { postId: string; emote: string }[] = []
      let keys: Record<string, unknown>[] | undefined = postIds.map((postId) => ({ postId, visitorId }))
      for (let attempt = 0; keys && keys.length > 0 && attempt < 3; attempt++) {
        const response: BatchGetCommandOutput = await doc.send(
          new BatchGetCommand({
            RequestItems: { [tables.reaction]: { Keys: keys, ProjectionExpression: 'postId, emote' } },
          }),
        )
        for (const item of response.Responses?.[tables.reaction] ?? []) {
          results.push({ postId: item.postId as string, emote: item.emote as string })
        }
        keys = response.UnprocessedKeys?.[tables.reaction]?.Keys
      }
      return results
    },
  }
}
