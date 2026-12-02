import { type ContactInput, hasErrors, normalizeContact, validateContact } from '../../../src/lib/contact'

export class ContactValidationError extends Error {
  constructor(fields: string[]) {
    super(`Invalid contact request: ${fields.join(', ')}`)
    this.name = 'ContactValidationError'
  }
}

export interface ContactRecord extends ContactInput {
  id: string
  status: 'new'
  submittedAt: string
  visitorId: string
}

export interface ContactStore {
  put(record: ContactRecord): Promise<void>
}

export interface SubmitArgs extends ContactInput {
  /** Honeypot: hidden from people, often filled in by bots. */
  website?: string | null
}

/**
 * Validates and stores a contact request. Honeypot hits get the same success response as a real
 * submission, so bots learn nothing, but nothing is stored.
 */
export async function submit(
  store: ContactStore,
  args: SubmitArgs,
  visitorId: string,
  now: () => Date = () => new Date(),
  newId: () => string = () => crypto.randomUUID(),
): Promise<{ ok: true }> {
  if (args.website?.trim()) return { ok: true }

  const input = normalizeContact({ name: args.name ?? '', email: args.email ?? '', phone: args.phone ?? undefined, message: args.message ?? '' })
  const errors = validateContact(input)
  if (hasErrors(errors)) throw new ContactValidationError(Object.keys(errors))

  await store.put({ ...input, id: newId(), status: 'new', submittedAt: now().toISOString(), visitorId })
  return { ok: true }
}
