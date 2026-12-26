// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { planAlertIdentities } from './alertIdentities'

describe('planAlertIdentities', () => {
  it('does nothing when alerts are off', () => {
    expect(planAlertIdentities({ fromAddress: '', sandboxRecipients: ['a@x.co'], manageIdentities: true })).toEqual({
      addresses: [],
      create: [],
      reference: [],
    })
  })

  it('creates identities for the sender and sandbox recipients, deduplicated and lowercased', () => {
    expect(
      planAlertIdentities({
        fromAddress: 'Alerts@Shop.com',
        sandboxRecipients: ['owner@shop.com', 'alerts@shop.com', ' '],
        manageIdentities: true,
      }),
    ).toEqual({
      addresses: ['alerts@shop.com', 'owner@shop.com'],
      create: ['alerts@shop.com', 'owner@shop.com'],
      reference: [],
    })
  })

  it('only references identities another stack already manages', () => {
    expect(
      planAlertIdentities({ fromAddress: 'alerts@shop.com', sandboxRecipients: [], manageIdentities: false }),
    ).toEqual({ addresses: ['alerts@shop.com'], create: [], reference: ['alerts@shop.com'] })
  })
})
