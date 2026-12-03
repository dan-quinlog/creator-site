import { defineBackend } from '@aws-amplify/backend'
import { PolicyStatement } from 'aws-cdk-lib/aws-iam'
import { auth } from './auth/resource'
import { data } from './data/resource'
import { publicFeed } from './functions/publicFeed/resource'
import { reactions } from './functions/reactions/resource'
import { storage } from './storage/resource'
import { submitContact } from './functions/submitContact/resource'

const backend = defineBackend({
  auth,
  data,
  storage,
  reactions,
  publicFeed,
  submitContact,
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

// Public feed Lambda: read-only queries on the Post status index.
const publicFeedFn = backend.publicFeed.resources.lambda
publicFeedFn.addToRolePolicy(
  new PolicyStatement({
    actions: ['dynamodb:Query'],
    resources: [`${postTable.tableArn}/index/byStatus`],
  }),
)
backend.publicFeed.addEnvironment('POST_TABLE_NAME', postTable.tableName)

// Contact Lambda: may only add new contact requests.
const contactTable = backend.data.resources.tables['ContactRequest']
contactTable.grant(backend.submitContact.resources.lambda, 'dynamodb:PutItem')
backend.submitContact.addEnvironment('CONTACT_TABLE_NAME', contactTable.tableName)
