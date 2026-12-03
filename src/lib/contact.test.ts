import { describe, expect, it } from 'vitest'
import { CONTACT_LIMITS, hasErrors, normalizeContact, validateContact } from './contact'

const valid = { name: 'Billy', email: 'billy@example.com', phone: '(555) 123-4567', message: 'Need a gate welded.' }

describe('normalizeContact', () => {
  it('trims fields and drops a blank phone', () => {
    expect(normalizeContact({ name: ' Billy ', email: ' b@x.co ', phone: '  ', message: ' Hi ' })).toEqual({
      name: 'Billy',
      email: 'b@x.co',
      message: 'Hi',
    })
  })
})

describe('validateContact', () => {
  it('accepts a complete request, with or without a phone', () => {
    expect(validateContact(valid)).toEqual({})
    expect(validateContact({ ...valid, phone: undefined })).toEqual({})
    expect(validateContact({ ...valid, phone: '+1 555.123.4567' })).toEqual({})
  })

  it('requires name, email, and message', () => {
    const errors = validateContact({ name: '', email: '', message: '' })
    expect(Object.keys(errors).sort()).toEqual(['email', 'message', 'name'])
    expect(hasErrors(errors)).toBe(true)
  })

  it.each(['billy', 'billy@', '@example.com', 'billy@example', 'bil ly@example.com'])('rejects email %s', (email) => {
    expect(validateContact({ ...valid, email }).email).toMatch(/valid email/)
  })

  it.each(['12345', 'call me', '555-123-4567 ext. 9', '1'.repeat(16)])('rejects phone %s', (phone) => {
    expect(validateContact({ ...valid, phone }).phone).toMatch(/valid phone/)
  })

  it('enforces length limits', () => {
    expect(validateContact({ ...valid, name: 'x'.repeat(CONTACT_LIMITS.name + 1) }).name).toBeDefined()
    expect(validateContact({ ...valid, message: 'x'.repeat(CONTACT_LIMITS.message + 1) }).message).toBeDefined()
    expect(validateContact({ ...valid, message: 'x'.repeat(CONTACT_LIMITS.message) })).toEqual({})
  })
})
