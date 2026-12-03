export interface AlertSettings {
  emailAlertsEnabled: boolean
  alertEmail?: string | null
}

export interface NewContactRequest {
  name: string
  email: string
  phone?: string | null
  message: string
  submittedAt: string
}

export interface AlertEmail {
  to: string
  replyTo: string
  subject: string
  text: string
}

export interface AlertOptions {
  businessName: string
  /** Link to the owner inbox, if known. */
  adminUrl?: string
}

/** Collapse line breaks (no header injection) and keep subjects short. */
function oneLine(value: string, max: number): string {
  const flat = value.replace(/[\r\n]+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat
}

/** The alert for one new request, or null when alerts are off or have no recipient. */
export function buildAlert(
  request: NewContactRequest,
  settings: AlertSettings | null,
  options: AlertOptions,
): AlertEmail | null {
  if (!settings?.emailAlertsEnabled || !settings.alertEmail) return null

  const when = new Date(request.submittedAt).toUTCString()
  const lines = [
    `New message from your ${options.businessName} website.`,
    '',
    `Name:  ${oneLine(request.name, 200)}`,
    `Email: ${request.email}`,
    ...(request.phone ? [`Phone: ${oneLine(request.phone, 60)}`] : []),
    `Sent:  ${when}`,
    '',
    request.message,
    '',
    '—',
    'Reply to this email to answer them directly.',
    ...(options.adminUrl ? [`Manage messages: ${options.adminUrl}`] : []),
  ]

  return {
    to: settings.alertEmail,
    replyTo: request.email,
    subject: oneLine(`New message from ${request.name}`, 100),
    text: lines.join('\n'),
  }
}

export interface AlertDeps {
  getSettings: () => Promise<AlertSettings | null>
  send: (email: AlertEmail) => Promise<void>
  options: AlertOptions
}

/**
 * Sends one alert per new request. Settings are read once per batch. A send failure throws, so the
 * stream retries the batch.
 */
export async function sendAlerts(requests: NewContactRequest[], deps: AlertDeps): Promise<number> {
  if (requests.length === 0) return 0
  const settings = await deps.getSettings()
  let sent = 0
  for (const request of requests) {
    const email = buildAlert(request, settings, deps.options)
    if (!email) continue
    await deps.send(email)
    sent++
  }
  return sent
}
