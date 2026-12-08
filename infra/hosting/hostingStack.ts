import { CfnOutput, CfnParameter, Stack, type StackProps } from 'aws-cdk-lib'
import { CfnApp, CfnBranch } from 'aws-cdk-lib/aws-amplify'
import { ManagedPolicy, Role, ServicePrincipal } from 'aws-cdk-lib/aws-iam'
import type { Construct } from 'constructs'

export interface HostedBranch {
  name: string
  stage: 'PRODUCTION' | 'BETA' | 'DEVELOPMENT'
  /** Build env vars, e.g. ALERT_FROM_ADDRESS. Empty values are left out. */
  environment?: Record<string, string | undefined>
}

export interface HostingStackProps extends StackProps {
  appName: string
  /** HTTPS URL of the GitHub repository. */
  repository: string
  branches: HostedBranch[]
}

/**
 * Single-page app rewrite: any path that isn't a static file serves index.html, so /admin and
 * /?tag=... work on refresh. (Amplify's documented SPA pattern; a plain /<*> rule would also
 * rewrite JS and CSS.)
 */
export const SPA_REWRITE = {
  source: '</^[^.]+$|\\.(?!(css|gif|ico|jpg|jpeg|js|png|txt|svg|woff|woff2|ttf|map|json|webp|webmanifest)$)([^.]+$)/>',
  target: '/index.html',
  status: '200',
}

/**
 * Amplify Hosting app connected to GitHub through the Amplify GitHub App. Each branch builds with
 * amplify.yml, which deploys that branch's own backend and then the site.
 */
export class HostingStack extends Stack {
  constructor(scope: Construct, id: string, props: HostingStackProps) {
    super(scope, id, props)

    // Used once by Amplify to connect the repo through the installed GitHub App; not stored by
    // Amplify, and safe to revoke after the first deploy. NoEcho keeps it out of stack output.
    const gitHubToken = new CfnParameter(this, 'GitHubAccessToken', {
      type: 'String',
      noEcho: true,
      description: 'GitHub token with access to the repository (used once to connect the Amplify GitHub App).',
    })

    // Role Amplify Hosting assumes to run `ampx pipeline-deploy` for each branch's backend.
    const serviceRole = new Role(this, 'AmplifyServiceRole', {
      assumedBy: new ServicePrincipal('amplify.amazonaws.com'),
      description: `Amplify Hosting backend deployments for ${props.appName}`,
      // AWS publishes this managed policy under the service-role/ path:
      // arn:aws:iam::aws:policy/service-role/AmplifyBackendDeployFullAccess
      managedPolicies: [ManagedPolicy.fromAwsManagedPolicyName('service-role/AmplifyBackendDeployFullAccess')],
    })

    const app = new CfnApp(this, 'App', {
      name: props.appName,
      repository: props.repository,
      accessToken: gitHubToken.valueAsString,
      iamServiceRole: serviceRole.roleArn,
      platform: 'WEB',
      customRules: [SPA_REWRITE],
    })

    for (const branch of props.branches) {
      const environmentVariables = Object.entries(branch.environment ?? {})
        .filter((entry): entry is [string, string] => Boolean(entry[1]))
        .map(([name, value]) => ({ name, value }))

      new CfnBranch(this, `Branch-${branch.name}`, {
        appId: app.attrAppId,
        branchName: branch.name,
        stage: branch.stage,
        framework: 'React',
        enableAutoBuild: true,
        ...(environmentVariables.length > 0 ? { environmentVariables } : {}),
      })

      new CfnOutput(this, `Url-${branch.name}`, {
        description: `Site URL for the ${branch.name} branch`,
        value: `https://${branch.name}.${app.attrDefaultDomain}`,
      })
    }

    new CfnOutput(this, 'AppId', { value: app.attrAppId, description: 'Amplify app id' })
  }
}
