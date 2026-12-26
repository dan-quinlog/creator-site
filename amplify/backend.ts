import { defineBackend } from '@aws-amplify/backend'
import { Stack } from 'aws-cdk-lib'
import { PolicyStatement } from 'aws-cdk-lib/aws-iam'
import { EventSourceMapping, FilterCriteria, FilterRule, StartingPosition } from 'aws-cdk-lib/aws-lambda'
import { EmailIdentity, Identity } from 'aws-cdk-lib/aws-ses'
import { planAlertIdentities } from './alertIdentities'
import { alertsConfig } from './alerts.config'
import { environmentName, userPoolName } from './naming'
import { projectConfig } from './project.config'
import { auth } from './auth/resource'
import { contactAlert } from './functions/contactAlert/resource'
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
  contactAlert,
})

// Only an admin can create users (the business owner). Visitors never sign up.
const { cfnUserPool } = backend.auth.resources.cfnResources
cfnUserPool.adminCreateUserConfig = {
  allowAdminCreateUserOnly: true,
}

// Name the user pool after the project and environment (e.g. "creator-site-main") so it's easy to
// identify in the console. Renaming updates the pool in place; it is not replaced.
const environment = environmentName(
  backend.stack.node.tryGetContext('amplify-backend-type'),
  backend.stack.node.tryGetContext('amplify-backend-name'),
)
cfnUserPool.userPoolName = userPoolName(projectConfig.projectName, environment)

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

// Contact alerts: new ContactRequest items stream to contactAlert, which emails the owner via SES.
const alertFn = backend.contactAlert.resources.lambda
// Use the Lambda's stack. Stack.of(table) is the table's own nested stack, and putting these there
// makes a circular dependency (table stack -> mapping -> Lambda -> policy -> table stream).
const alertStack = Stack.of(alertFn)
const settingsTable = backend.data.resources.tables['SiteSettings']
settingsTable.grant(alertFn, 'dynamodb:GetItem')

const streamPolicy = new PolicyStatement({
  actions: ['dynamodb:DescribeStream', 'dynamodb:GetRecords', 'dynamodb:GetShardIterator', 'dynamodb:ListStreams'],
  resources: [contactTable.tableStreamArn!],
})
alertFn.addToRolePolicy(streamPolicy)
// The mapping references the function, which already depends on its role policy (incl. stream read).
new EventSourceMapping(alertStack, 'ContactAlertStream', {
  target: alertFn,
  eventSourceArn: contactTable.tableStreamArn!,
  startingPosition: StartingPosition.LATEST,
  batchSize: 10,
  retryAttempts: 3,
  bisectBatchOnError: true,
  filters: [FilterCriteria.filter({ eventName: FilterRule.isEqual('INSERT') })],
})

backend.contactAlert.addEnvironment('SETTINGS_TABLE_NAME', settingsTable.tableName)
backend.contactAlert.addEnvironment('ALERT_FROM_ADDRESS', alertsConfig.fromAddress)
backend.contactAlert.addEnvironment('ALERT_FROM_NAME', alertsConfig.fromName)
backend.contactAlert.addEnvironment('ALERT_ADMIN_URL', alertsConfig.adminUrl)

// SES identities: the sender, plus recipients while the account is in the SES sandbox. Creating an
// email identity makes SES send that address a verification link. Only one stack per account and
// region can manage a given address, so other stacks sending from it set ALERT_MANAGE_IDENTITIES=false
// and reference the existing identity by ARN instead.
const identityPlan = planAlertIdentities(alertsConfig)
if (identityPlan.addresses.length > 0) {
  const created = identityPlan.create.map(
    (address) =>
      new EmailIdentity(alertStack, `AlertIdentity${address.replace(/[^a-z0-9]/g, '')}`, {
        identity: Identity.email(address),
      }).emailIdentityArn,
  )
  const referenced = identityPlan.reference.map((address) =>
    alertStack.formatArn({ service: 'ses', resource: 'identity', resourceName: address }),
  )
  alertFn.addToRolePolicy(
    new PolicyStatement({
      actions: ['ses:SendEmail'],
      resources: [...created, ...referenced],
    }),
  )
}
