import { App } from 'aws-cdk-lib'
import { projectConfig } from '../../amplify/project.config'
import { HostingStack } from './hostingStack'

/**
 * Hosting for this copy of the site. The app name, stack name, and repository come from
 * amplify/project.config.ts, so copies in the same AWS account don't collide. Alert addresses come
 * from the environment at deploy time (never committed):
 *   MAIN_ALERT_FROM_ADDRESS, MAIN_ALERT_SANDBOX_RECIPIENTS, MAIN_ALERT_ADMIN_URL, MAIN_ALERT_MANAGE_IDENTITIES
 *   STAGING_ALERT_FROM_ADDRESS, STAGING_ALERT_SANDBOX_RECIPIENTS, STAGING_ALERT_ADMIN_URL, STAGING_ALERT_MANAGE_IDENTITIES
 * Leave them unset to keep alerts off for that branch.
 */
const alertEnvironment = (prefix: string) => ({
  ALERT_FROM_ADDRESS: process.env[`${prefix}_ALERT_FROM_ADDRESS`],
  ALERT_SANDBOX_RECIPIENTS: process.env[`${prefix}_ALERT_SANDBOX_RECIPIENTS`],
  ALERT_ADMIN_URL: process.env[`${prefix}_ALERT_ADMIN_URL`],
  ALERT_MANAGE_IDENTITIES: process.env[`${prefix}_ALERT_MANAGE_IDENTITIES`],
})

const app = new App()

new HostingStack(app, `${projectConfig.projectName}-hosting`, {
  env: { region: 'us-east-1' },
  appName: projectConfig.projectName,
  repository: projectConfig.repository,
  branches: [
    { name: 'main', stage: 'PRODUCTION', environment: alertEnvironment('MAIN') },
    { name: 'staging', stage: 'BETA', environment: alertEnvironment('STAGING') },
  ],
})
