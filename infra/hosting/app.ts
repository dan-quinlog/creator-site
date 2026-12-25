import { App } from 'aws-cdk-lib'
import { projectConfig } from '../../amplify/project.config'
import { HostingStack } from './hostingStack'

/**
 * Hosting for this business's copy of the site. The app name comes from amplify/project.config.ts;
 * when standing up a new business, change it there and set the repository here. Alert addresses come from the environment at deploy time (never committed):
 *   MAIN_ALERT_FROM_ADDRESS, MAIN_ALERT_SANDBOX_RECIPIENTS, MAIN_ALERT_ADMIN_URL
 *   STAGING_ALERT_FROM_ADDRESS, STAGING_ALERT_SANDBOX_RECIPIENTS, STAGING_ALERT_ADMIN_URL
 * Leave them unset to keep alerts off for that branch.
 */
const alertEnvironment = (prefix: string) => ({
  ALERT_FROM_ADDRESS: process.env[`${prefix}_ALERT_FROM_ADDRESS`],
  ALERT_SANDBOX_RECIPIENTS: process.env[`${prefix}_ALERT_SANDBOX_RECIPIENTS`],
  ALERT_ADMIN_URL: process.env[`${prefix}_ALERT_ADMIN_URL`],
})

const app = new App()

new HostingStack(app, 'creator-site-hosting', {
  env: { region: 'us-east-1' },
  appName: projectConfig.projectName,
  repository: 'https://github.com/dan-quinlog/creator-site',
  branches: [
    { name: 'main', stage: 'PRODUCTION', environment: alertEnvironment('MAIN') },
    { name: 'staging', stage: 'BETA', environment: alertEnvironment('STAGING') },
  ],
})
