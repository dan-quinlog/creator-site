import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { AlertSettings, OwnerApi } from './api'
import { SettingsPage } from './SettingsPage'

type SettingsApi = Pick<OwnerApi, 'getAlertSettings' | 'saveAlertSettings'>

function setup(initial: AlertSettings = { emailAlertsEnabled: false, alertEmail: '' }, overrides: Partial<SettingsApi> = {}) {
  const api: SettingsApi = {
    getAlertSettings: vi.fn(async () => initial),
    saveAlertSettings: vi.fn(async (s: AlertSettings) => s),
    ...overrides,
  }
  render(<SettingsPage api={api} ownerEmail="owner@example.com" />)
  return { api, user: userEvent.setup() }
}

const toggle = () => screen.findByRole('checkbox', { name: /Email me when someone sends a message/ })

describe('SettingsPage', () => {
  it('starts with alerts off and the address field disabled', async () => {
    setup()
    expect(await toggle()).not.toBeChecked()
    expect(screen.getByLabelText('Send alerts to')).toBeDisabled()
  })

  it('turns alerts on, suggesting the sign-in address, and saves', async () => {
    const { api, user } = setup()
    await user.click(await toggle())
    const email = screen.getByLabelText('Send alerts to')
    expect(email).toBeEnabled()
    expect(email).toHaveValue('owner@example.com')

    await user.clear(email)
    await user.type(email, ' shop@example.com ')
    await user.click(screen.getByRole('button', { name: 'Save settings' }))
    expect(api.saveAlertSettings).toHaveBeenCalledWith({ emailAlertsEnabled: true, alertEmail: 'shop@example.com' })
    expect(screen.getByRole('status')).toHaveTextContent('New messages will be emailed to shop@example.com.')
  })

  it('requires a valid address when alerts are on', async () => {
    const { api, user } = setup()
    await user.click(await toggle())
    const email = screen.getByLabelText('Send alerts to')
    await user.clear(email)
    await user.type(email, 'not-an-email')
    await user.click(screen.getByRole('button', { name: 'Save settings' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Enter the email address that should receive alerts.')
    expect(email).toHaveFocus()
    expect(api.saveAlertSettings).not.toHaveBeenCalled()
  })

  it('turns alerts off but keeps the saved address', async () => {
    const { api, user } = setup({ emailAlertsEnabled: true, alertEmail: 'shop@example.com' })
    await user.click(await toggle())
    await user.click(screen.getByRole('button', { name: 'Save settings' }))
    expect(api.saveAlertSettings).toHaveBeenCalledWith({ emailAlertsEnabled: false, alertEmail: 'shop@example.com' })
    expect(screen.getByRole('status')).toHaveTextContent('Email alerts are off.')
  })

  it('shows load and save errors', async () => {
    const { user } = setup(undefined, {
      saveAlertSettings: vi.fn(async () => {
        throw new Error('Saving settings failed: Network error')
      }),
    })
    await user.click(await toggle())
    await user.click(screen.getByRole('button', { name: 'Save settings' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Network error')
  })
})
