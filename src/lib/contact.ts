/**
 * Contact form rules, shared by the browser form and the submitContact Lambda so both agree.
 * Keep this file free of browser-only imports (the Lambda bundles it).
 */

export interface ContactInput {
  name: string
  email: string
  phone?: string
  message: string
}

export const CONTACT_LIMITS = { name: 100, email: 254, phone: 40, message: 5000 } as const

export type ContactErrors = Partial<Record<keyof ContactInput, string>>

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_CHARS = /^[0-9+().\-\s]+$/

/** Basic shape check used by the contact form and the alert settings. */
export const isValidEmail = (value: string) => value.length <= CONTACT_LIMITS.email && EMAIL.test(value)

/** Trim everything; an empty phone becomes undefined. */
export function normalizeContact(input: ContactInput): ContactInput {
  const phone = input.phone?.trim()
  return {
    name: input.name.trim(),
    email: input.email.trim(),
    ...(phone ? { phone } : {}),
    message: input.message.trim(),
  }
}

/** Field errors for a normalized input; empty when valid. */
export function validateContact(input: ContactInput): ContactErrors {
  const errors: ContactErrors = {}

  if (!input.name) errors.name = 'Please enter your name.'
  else if (input.name.length > CONTACT_LIMITS.name) errors.name = `Please keep your name under ${CONTACT_LIMITS.name} characters.`

  if (!input.email) errors.email = 'Please enter your email so we can reply.'
  else if (input.email.length > CONTACT_LIMITS.email || !EMAIL.test(input.email))
    errors.email = 'Please enter a valid email address, like you@example.com.'

  if (input.phone) {
    const digits = input.phone.replace(/\D/g, '').length
    if (input.phone.length > CONTACT_LIMITS.phone || !PHONE_CHARS.test(input.phone) || digits < 7 || digits > 15)
      errors.phone = 'Please enter a valid phone number, or leave it blank.'
  }

  if (!input.message) errors.message = 'Please tell us a little about your project.'
  else if (input.message.length > CONTACT_LIMITS.message)
    errors.message = `Please keep your message under ${CONTACT_LIMITS.message} characters.`

  return errors
}

export const hasErrors = (errors: ContactErrors) => Object.keys(errors).length > 0
