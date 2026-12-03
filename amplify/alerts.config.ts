/**
 * Email alerts for new contact requests, set per business. Backend-only: none of this is bundled
 * into the public site. Leave `fromAddress` empty to deploy with alerts switched off.
 */
export const alertsConfig: {
  fromAddress: string
  fromName: string
  sandboxRecipients: string[]
  adminUrl: string
} = {
  /**
   * The address alerts are sent from. Deploying creates an SES identity for it, and SES emails a
   * verification link that must be clicked before anything sends. In production, use an address
   * at the business's own domain (verified with DKIM) for good deliverability.
   */
  fromAddress: '',
  /** Shown as the sender name in the owner's inbox. */
  fromName: 'Website contact form',
  /**
   * While the AWS account's SES is in sandbox mode, every recipient must be verified too. List the
   * alert recipient(s) here (deploying sends each a verification email). Empty this list once the
   * account has SES production access.
   */
  sandboxRecipients: [],
  /** Optional link to the owner inbox, included in each alert, e.g. https://example.com/admin */
  adminUrl: '',
}
