import { defineBackend } from '@aws-amplify/backend'
import { auth } from './auth/resource'
import { data } from './data/resource'
import { reactions } from './functions/reactions/resource'
import { storage } from './storage/resource'

const backend = defineBackend({
  auth,
  data,
  storage,
  reactions,
})

// Only an admin can create users (the business owner). Visitors never sign up.
backend.auth.resources.cfnResources.cfnUserPool.adminCreateUserConfig = {
  allowAdminCreateUserOnly: true,
}

// Reactions Lambda: direct table access, limited to the actions it performs.
const reactionsFn = backend.reactions.resources.lambda
const postTable = backend.data.resources.tables['Post']
const reactionTable = backend.data.resources.tables['PostReaction']

postTable.grant(reactionsFn, 'dynamodb:GetItem', 'dynamodb:UpdateItem', 'dynamodb:ConditionCheckItem')
reactionTable.grant(
  reactionsFn,
  'dynamodb:GetItem',
  'dynamodb:BatchGetItem',
  'dynamodb:PutItem',
  'dynamodb:DeleteItem',
  'dynamodb:ConditionCheckItem',
)

backend.reactions.addEnvironment('POST_TABLE_NAME', postTable.tableName)
backend.reactions.addEnvironment('POST_REACTION_TABLE_NAME', reactionTable.tableName)
