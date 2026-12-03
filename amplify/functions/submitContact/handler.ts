import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb'
import type { AppSyncIdentityIAM } from 'aws-lambda'
import { type ContactStore, type SubmitArgs, submit } from './logic'

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}))
const tableName = process.env.CONTACT_TABLE_NAME!

const store: ContactStore = {
  async put(record) {
    // Shaped like an Amplify-managed ContactRequest so the Owner can read it through the API.
    await doc.send(
      new PutCommand({
        TableName: tableName,
        Item: { ...record, __typename: 'ContactRequest', createdAt: record.submittedAt, updatedAt: record.submittedAt },
        ConditionExpression: 'attribute_not_exists(id)',
      }),
    )
  },
}

/** Amplify Gen 2 Lambda resolvers get fieldName and arguments at the top level. */
interface ResolverEvent {
  arguments: SubmitArgs
  identity: unknown
}

export const handler = async (event: ResolverEvent) => {
  const visitorId = (event.identity as AppSyncIdentityIAM | null)?.cognitoIdentityId
  if (!visitorId) throw new Error('Unauthorized: missing identity')
  return submit(store, event.arguments, visitorId)
}
