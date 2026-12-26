/**
 * Email alerts for new contact requests, set per business. Backend-only: none of this is bundled
 * into the public site.
 *
 * Addresses are read from environment variables at deploy time so they stay out of the (public)
 * repo. For a local sandbox, put them in the gitignored .env.local and pass them to `ampx`; for
 * hosted branches, set them as build environment variables. With no ALERT_FROM_ADDRESS, the
 * backend deploys with alerts switched off.
 *
 *   ALERT_FROM_ADDRESS        sender; deploying creates an SES identity and SES emails it a
 *                             verification link. In production use the business's own domain
 *                             (ideally verified with DKIM).
 *   ALERT_SANDBOX_RECIPIENTS  comma-separated; while the account's SES is in sandbox mode every
 *                             recipient must be verified too. Leave unset once SES has production
 *                             access.
 *   ALERT_ADMIN_URL           optional link to the owner inbox, e.g. https://example.com/admin
 *   ALERT_MANAGE_IDENTITIES   default true. Set to "false" when another stack in the same account and
 *                             region already manages these addresses' SES identities (an address can
 *                             be a CloudFormation-managed identity in only one stack). This stack then
 *                             sends from the existing, already-verified identity.
 */
const list = (value: string | undefined) =>
  (value ?? '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean)

export const alertsConfig = {
  fromAddress: (process.env.ALERT_FROM_ADDRESS ?? '').trim(),
  /** Shown as the sender name in the owner's inbox. */
  fromName: process.env.ALERT_FROM_NAME?.trim() || 'Website contact form',
  sandboxRecipients: list(process.env.ALERT_SANDBOX_RECIPIENTS),
  adminUrl: (process.env.ALERT_ADMIN_URL ?? '').trim(),
  manageIdentities: (process.env.ALERT_MANAGE_IDENTITIES ?? '').trim().toLowerCase() !== 'false',
}
