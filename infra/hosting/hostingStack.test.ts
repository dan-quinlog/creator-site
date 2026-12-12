// @vitest-environment node
import { App } from 'aws-cdk-lib'
import { Match, Template } from 'aws-cdk-lib/assertions'
import { describe, expect, it } from 'vitest'
import { HostingStack, SPA_REWRITE } from './hostingStack'

function synth(env: Record<string, string | undefined> = {}) {
  const app = new App()
  const stack = new HostingStack(app, 'test-hosting', {
    appName: 'creator-site',
    repository: 'https://github.com/example/creator-site',
    branches: [
      { name: 'main', stage: 'PRODUCTION', environment: env },
      { name: 'staging', stage: 'BETA' },
    ],
  })
  return Template.fromStack(stack)
}

// Loading aws-cdk-lib and synthesizing is slow, especially alongside other suites.
describe('HostingStack', { timeout: 30_000 }, () => {
  it('connects the repo with a hidden, deploy-time GitHub token', () => {
    const template = synth()
    template.hasParameter('GitHubAccessToken', { Type: 'String', NoEcho: true })
    template.hasResourceProperties('AWS::Amplify::App', {
      Name: 'creator-site',
      Repository: 'https://github.com/example/creator-site',
      AccessToken: { Ref: 'GitHubAccessToken' },
      Platform: 'WEB',
    })
  })

  it('rewrites non-file paths to index.html so /admin survives a refresh', () => {
    synth().hasResourceProperties('AWS::Amplify::App', {
      CustomRules: [{ Source: SPA_REWRITE.source, Target: '/index.html', Status: '200' }],
    })
  })

  it('keeps static files out of the rewrite', () => {
    const pattern = new RegExp(SPA_REWRITE.source.slice(2, -2))
    expect(pattern.test('/admin')).toBe(true)
    expect(pattern.test('/admin/posts')).toBe(true)
    expect(pattern.test('/assets/index-abc123.js')).toBe(false)
    expect(pattern.test('/assets/index-abc123.css')).toBe(false)
    expect(pattern.test('/sample/meadow.svg')).toBe(false)
  })

  it('gives Amplify a service role for backend deploys', () => {
    const template = synth()
    template.hasResourceProperties('AWS::IAM::Role', {
      AssumeRolePolicyDocument: {
        Statement: [Match.objectLike({ Principal: { Service: 'amplify.amazonaws.com' } })],
      },
      ManagedPolicyArns: [
        { 'Fn::Join': ['', Match.arrayWith([Match.stringLikeRegexp(':iam::aws:policy/service-role/AmplifyBackendDeployFullAccess$')])] },
      ],
    })
    template.hasResourceProperties('AWS::Amplify::App', { IAMServiceRole: { 'Fn::GetAtt': [Match.anyValue(), 'Arn'] } })
  })

  it('auto-builds main and staging', () => {
    const template = synth()
    template.resourceCountIs('AWS::Amplify::Branch', 2)
    template.hasResourceProperties('AWS::Amplify::Branch', { BranchName: 'main', Stage: 'PRODUCTION', EnableAutoBuild: true })
    template.hasResourceProperties('AWS::Amplify::Branch', { BranchName: 'staging', Stage: 'BETA', EnableAutoBuild: true })
  })

  it('sets only the alert variables that are provided', () => {
    const template = synth({ ALERT_FROM_ADDRESS: 'alerts@example.com', ALERT_SANDBOX_RECIPIENTS: undefined, ALERT_ADMIN_URL: '' })
    template.hasResourceProperties('AWS::Amplify::Branch', {
      BranchName: 'main',
      EnvironmentVariables: [{ Name: 'ALERT_FROM_ADDRESS', Value: 'alerts@example.com' }],
    })
    template.hasResourceProperties('AWS::Amplify::Branch', {
      BranchName: 'staging',
      EnvironmentVariables: Match.absent(),
    })
  })

  it('outputs the app id and each branch URL', () => {
    const outputs = synth().findOutputs('*')
    expect(Object.keys(outputs).sort()).toEqual(['AppId', 'Urlmain', 'Urlstaging'])
  })
})
