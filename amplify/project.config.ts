/**
 * Identity of this copy of the site. Set both values when standing up a new site
 * (see docs/new-site.md).
 *
 * - `projectName` names the Amplify Hosting app and its CloudFormation stack, and prefixes resource
 *   names (e.g. the user pool "<projectName>-main"), so each site's resources are easy to tell apart.
 *   Lowercase letters, digits, and dashes. It must match `name` in package.json: Amplify names sandbox
 *   stacks after package.json, so two copies sharing a name would overwrite each other's sandbox.
 * - `repository` is the GitHub repo that Amplify Hosting builds from.
 */
export const projectConfig = {
  projectName: 'creator-site',
  repository: 'https://github.com/dan-quinlog/creator-site',
}
