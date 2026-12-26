export interface AlertIdentityPlan {
  /** Every address the alert Lambda may send as or to (sender plus SES-sandbox recipients), lowercased. */
  addresses: string[]
  /** Addresses this stack creates SES identities for (and SES emails a verification link). */
  create: string[]
  /** Addresses whose identities already exist elsewhere in the account; only referenced by ARN. */
  reference: string[]
}

/**
 * Decides which SES email identities a stack creates versus references. An email address can be a
 * CloudFormation-managed identity in only one stack per account and region, so when several copies
 * (or a copy's sandbox and hosted branches) send from the same address, exactly one of them manages
 * the identity and the rest set ALERT_MANAGE_IDENTITIES=false.
 */
export function planAlertIdentities(config: {
  fromAddress: string
  sandboxRecipients: string[]
  manageIdentities: boolean
}): AlertIdentityPlan {
  if (!config.fromAddress) return { addresses: [], create: [], reference: [] }
  const addresses = [...new Set([config.fromAddress, ...config.sandboxRecipients].map((a) => a.trim().toLowerCase()))].filter(
    Boolean,
  )
  return config.manageIdentities
    ? { addresses, create: addresses, reference: [] }
    : { addresses, create: [], reference: addresses }
}
