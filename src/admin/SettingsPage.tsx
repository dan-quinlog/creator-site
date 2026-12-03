import { type FormEvent, useEffect, useState } from 'react'
import { isValidEmail } from '../lib/contact'
import type { AlertSettings, OwnerApi } from './api'

interface SettingsPageProps {
  api: Pick<OwnerApi, 'getAlertSettings' | 'saveAlertSettings'>
  /** Suggested alert address the first time alerts are turned on. */
  ownerEmail?: string
}

export function SettingsPage({ api, ownerEmail }: SettingsPageProps) {
  const [settings, setSettings] = useState<AlertSettings | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    api.getAlertSettings().then(
      (loaded) => {
        if (!cancelled) setSettings(loaded)
      },
      (e: unknown) => {
        if (cancelled) return
        setError(e instanceof Error ? e.message : 'Settings could not be loaded.')
      },
    )
    return () => {
      cancelled = true
    }
  }, [api])

  const change = (next: AlertSettings) => {
    setSettings(next)
    setNotice(null)
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!settings) return
    const email = settings.alertEmail.trim()
    if (settings.emailAlertsEnabled && !isValidEmail(email)) {
      setError('Enter the email address that should receive alerts.')
      document.getElementById('alert-email')?.focus()
      return
    }
    if (email && !isValidEmail(email)) {
      setError('That email address doesn’t look right.')
      document.getElementById('alert-email')?.focus()
      return
    }
    setSaving(true)
    setError(null)
    try {
      setSettings(await api.saveAlertSettings({ ...settings, alertEmail: email }))
      setNotice(settings.emailAlertsEnabled ? `Saved. New messages will be emailed to ${email}.` : 'Saved. Email alerts are off.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Settings could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="admin-section" aria-labelledby="settings-heading">
      <h2 id="settings-heading">Settings</h2>

      {settings === null && !error && <p className="admin-empty">Loading…</p>}
      {settings && (
        <form className="settings-form" onSubmit={save} noValidate>
          <fieldset>
            <legend>Email alerts</legend>
            <label className="settings-form__toggle">
              <input
                type="checkbox"
                checked={settings.emailAlertsEnabled}
                onChange={(e) =>
                  change({
                    emailAlertsEnabled: e.target.checked,
                    // Pre-fill with the owner's sign-in address the first time.
                    alertEmail: settings.alertEmail || (e.target.checked ? (ownerEmail ?? '') : ''),
                  })
                }
              />
              Email me when someone sends a message through the contact form
            </label>

            <label htmlFor="alert-email">Send alerts to</label>
            <input
              id="alert-email"
              type="email"
              autoComplete="email"
              value={settings.alertEmail}
              disabled={!settings.emailAlertsEnabled}
              aria-invalid={error && settings.emailAlertsEnabled ? true : undefined}
              onChange={(e) => change({ ...settings, alertEmail: e.target.value })}
            />
            <p className="admin-hint">
              Each alert includes the message and their contact details. Reply to the alert to answer them directly.
              Check your spam folder for the first one.
            </p>
          </fieldset>

          <button type="submit" className="button" disabled={saving}>
            {saving ? 'Saving…' : 'Save settings'}
          </button>
        </form>
      )}

      {notice && (
        <p role="status" className="admin-notice">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="admin-error">
          {error}
        </p>
      )}
    </section>
  )
}
