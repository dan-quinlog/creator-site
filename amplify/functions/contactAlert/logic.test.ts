// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { type AlertEmail, type NewContactRequest, buildAlert, sendAlerts } from './logic'

const request: NewContactRequest = {
  name: 'Billy',
  email: 'billy@example.com',
  phone: '(555) 123-4567',
  message: 'Need a gate.\nBy spring.',
  submittedAt: '2026-12-03T15:00:00.000Z',
}
const on = { emailAlertsEnabled: true, alertEmail: 'owner@example.com' }
const options = { businessName: 'Fern & Stone', adminUrl: 'https://fern.test/admin' }

describe('buildAlert', () => {
  it('addresses the owner, with Reply-To set to the visitor', () => {
    const email = buildAlert(request, on, options)!
    expect(email.to).toBe('owner@example.com')
    expect(email.replyTo).toBe('billy@example.com')
    expect(email.subject).toBe('New message from Billy')
  })

  it('includes the details, the full message, and the inbox link', () => {
    const { text } = buildAlert(request, on, options)!
    expect(text).toContain('New message from your Fern & Stone website.')
    expect(text).toContain('Email: billy@example.com')
    expect(text).toContain('Phone: (555) 123-4567')
    expect(text).toContain('Need a gate.\nBy spring.')
    expect(text).toContain('Manage messages: https://fern.test/admin')
  })

  it('leaves out an empty phone and a missing inbox link', () => {
    const { text } = buildAlert({ ...request, phone: null }, on, { businessName: 'Fern & Stone' })!
    expect(text).not.toContain('Phone:')
    expect(text).not.toContain('Manage messages')
  })

  it('keeps the subject on one line and short', () => {
    const { subject } = buildAlert({ ...request, name: `Billy\r\nBcc: spam@example.com ${'x'.repeat(200)}` }, on, options)!
    expect(subject).not.toMatch(/[\r\n]/)
    expect(subject.length).toBeLessThanOrEqual(100)
  })

  it('sends nothing when alerts are off, unset, or have no address', () => {
    expect(buildAlert(request, { ...on, emailAlertsEnabled: false }, options)).toBeNull()
    expect(buildAlert(request, { emailAlertsEnabled: true, alertEmail: null }, options)).toBeNull()
    expect(buildAlert(request, null, options)).toBeNull()
  })
})

describe('sendAlerts', () => {
  it('reads settings once per batch and sends one alert per request', async () => {
    const getSettings = vi.fn(async () => on)
    const sent: AlertEmail[] = []
    const count = await sendAlerts([request, { ...request, name: 'Dana' }], {
      getSettings,
      send: async (e) => void sent.push(e),
      options,
    })
    expect(count).toBe(2)
    expect(getSettings).toHaveBeenCalledOnce()
    expect(sent.map((e) => e.subject)).toEqual(['New message from Billy', 'New message from Dana'])
  })

  it('skips the settings read for an empty batch', async () => {
    const getSettings = vi.fn()
    expect(await sendAlerts([], { getSettings, send: vi.fn(), options })).toBe(0)
    expect(getSettings).not.toHaveBeenCalled()
  })

  it('sends nothing when alerts are off', async () => {
    const send = vi.fn()
    await sendAlerts([request], { getSettings: async () => ({ emailAlertsEnabled: false }), send, options })
    expect(send).not.toHaveBeenCalled()
  })

  it('lets a send failure through so the stream retries', async () => {
    await expect(
      sendAlerts([request], {
        getSettings: async () => on,
        send: async () => {
          throw new Error('Throttled')
        },
        options,
      }),
    ).rejects.toThrow('Throttled')
  })
})
