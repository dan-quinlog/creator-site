// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { type ContactRecord, ContactValidationError, submit } from './logic'

const fixedNow = () => new Date('2026-12-02T15:00:00.000Z')
const fixedId = () => 'req-1'

function memoryStore() {
  const saved: ContactRecord[] = []
  return { saved, store: { put: vi.fn(async (r: ContactRecord) => void saved.push(r)) } }
}

describe('submit', () => {
  it('stores a normalized request as new', async () => {
    const { saved, store } = memoryStore()
    const result = await submit(
      store,
      { name: ' Billy ', email: 'billy@example.com ', phone: ' ', message: ' Gate repair ', website: '' },
      'us-east-1:visitor',
      fixedNow,
      fixedId,
    )
    expect(result).toEqual({ ok: true })
    expect(saved).toEqual([
      {
        id: 'req-1',
        name: 'Billy',
        email: 'billy@example.com',
        message: 'Gate repair',
        status: 'new',
        submittedAt: '2026-12-02T15:00:00.000Z',
        visitorId: 'us-east-1:visitor',
      },
    ])
  })

  it('keeps a valid phone number', async () => {
    const { saved, store } = memoryStore()
    await submit(store, { name: 'B', email: 'b@x.co', phone: '555-123-4567', message: 'Hi' }, 'v', fixedNow, fixedId)
    expect(saved[0].phone).toBe('555-123-4567')
  })

  it('quietly drops honeypot hits without storing anything', async () => {
    const { store } = memoryStore()
    const result = await submit(store, { name: '', email: 'spam', message: '', website: 'http://spam.test' }, 'v')
    expect(result).toEqual({ ok: true })
    expect(store.put).not.toHaveBeenCalled()
  })

  it('rejects invalid requests, naming the fields', async () => {
    const { store } = memoryStore()
    await expect(submit(store, { name: 'B', email: 'nope', message: '' }, 'v')).rejects.toThrow(
      new ContactValidationError(['email', 'message']),
    )
    expect(store.put).not.toHaveBeenCalled()
  })

  it('tolerates null optional fields from GraphQL', async () => {
    const { saved, store } = memoryStore()
    await submit(
      store,
      { name: 'B', email: 'b@x.co', phone: null as unknown as undefined, message: 'Hi', website: null },
      'v',
      fixedNow,
      fixedId,
    )
    expect(saved[0]).not.toHaveProperty('phone')
  })
})
