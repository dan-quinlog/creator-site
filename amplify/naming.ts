/** Amplify's deployment types, as passed to the CDK synth in the `amplify-backend-type` context key. */
export type DeploymentType = 'branch' | 'sandbox' | 'standalone'

/**
 * The environment a backend belongs to, for resource names: the branch name for hosted branches
 * ("main", "staging"), "sandbox-<identifier>" for personal sandboxes.
 */
export function environmentName(type: string | undefined, name: string | undefined): string {
  if (!name) throw new Error('Amplify did not provide a backend name (amplify-backend-name context).')
  const slug = name.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')
  if (!slug) throw new Error(`Backend name "${name}" has no usable characters for resource names.`)
  switch (type) {
    case 'branch':
    case 'standalone':
      return slug
    case 'sandbox':
      return `sandbox-${slug}`
    default:
      throw new Error(`Unknown Amplify deployment type "${type}" (amplify-backend-type context).`)
  }
}

/** Cognito user pool name: "<project>-<environment>", within Cognito's 128-character limit. */
export function userPoolName(projectName: string, environment: string): string {
  if (!/^[a-z0-9-]+$/.test(projectName)) {
    throw new Error(`projectName "${projectName}" must be lowercase letters, digits, and dashes.`)
  }
  return `${projectName}-${environment}`.slice(0, 128)
}
