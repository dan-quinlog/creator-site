import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { CONTACT_LIMITS, type ContactErrors, type ContactInput, hasErrors, normalizeContact, validateContact } from '../lib/contact'
import './ContactDialog.css'

interface ContactDialogProps {
  open: boolean
  onClose: () => void
  onSubmit: (input: ContactInput & { website?: string }) => Promise<void>
  heading: string
  intro: string
  successText: string
  /** Offered as a fallback if sending fails. */
  phone?: string
}

type Fields = Required<Omit<ContactInput, 'phone'>> & { phone: string; website: string }
const EMPTY: Fields = { name: '', email: '', phone: '', message: '', website: '' }
const FIELD_ORDER: (keyof ContactInput)[] = ['name', 'email', 'phone', 'message']

/**
 * Contact pop-up on a native modal <dialog>. It stays mounted while closed, so a half-written
 * message survives an accidental close. Validation uses the same rules as the server.
 */
export function ContactDialog({ open, onClose, onSubmit, heading, intro, successText, phone }: ContactDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState<Fields>(EMPTY)
  const [errors, setErrors] = useState<ContactErrors>({})
  const [status, setStatus] = useState<'editing' | 'sending' | 'sent' | 'failed'>('editing')
  const [sentName, setSentName] = useState('')
  const ids = { heading: useId(), intro: useId(), base: useId() }
  const fieldId = (name: string) => `${ids.base}-${name}`

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (open) {
      // jsdom and very old browsers lack showModal; the open attribute still renders it.
      if (typeof d.showModal === 'function') {
        if (!d.open) d.showModal()
      } else {
        d.setAttribute('open', '')
      }
    } else if (typeof d.close === 'function') {
      if (d.open) d.close()
    } else {
      d.removeAttribute('open')
    }
  }, [open])

  const close = () => {
    // After a successful send, the next opening starts fresh.
    if (status === 'sent') setStatus('editing')
    onClose()
  }

  const update = (field: keyof Fields, value: string) => {
    const next = { ...values, [field]: value }
    setValues(next)
    // Once a field has been flagged, re-check it as the visitor fixes it.
    if (field !== 'website' && errors[field]) {
      setErrors((e) => ({ ...e, [field]: validateContact(normalizeContact(next))[field] }))
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const input = normalizeContact(values)
    const found = validateContact(input)
    setErrors(found)
    if (hasErrors(found)) {
      const first = FIELD_ORDER.find((f) => found[f])
      form.current?.querySelector<HTMLElement>(`#${CSS.escape(fieldId(first!))}`)?.focus()
      return
    }
    setStatus('sending')
    try {
      await onSubmit({ ...input, website: values.website })
      setSentName(input.name)
      setValues(EMPTY)
      setStatus('sent')
    } catch {
      setStatus('failed')
    }
  }

  const field = (name: keyof ContactInput, label: string, input: React.ReactNode, hint?: string) => (
    <div className={`contact-field${errors[name] ? ' contact-field--invalid' : ''}`}>
      <label htmlFor={fieldId(name)}>
        {label}
        {hint && <span className="contact-field__hint"> {hint}</span>}
      </label>
      {input}
      {errors[name] && (
        <p id={`${fieldId(name)}-error`} className="contact-field__error">
          {errors[name]}
        </p>
      )}
    </div>
  )

  const a11y = (name: keyof ContactInput) => ({
    id: fieldId(name),
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${fieldId(name)}-error` : undefined,
  })

  return (
    <dialog
      ref={dialog}
      className="contact-dialog"
      aria-labelledby={ids.heading}
      aria-describedby={ids.intro}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          close()
        }
      }}
    >
      <div className="contact-dialog__card">
        <button type="button" className="contact-dialog__close" aria-label="Close" onClick={close}>
          ×
        </button>

        {status === 'sent' ? (
          <div className="contact-dialog__sent" role="status">
            <h2 id={ids.heading}>Thanks, {sentName}!</h2>
            <p id={ids.intro}>{successText}</p>
            <button type="button" className="button" onClick={close}>
              Close
            </button>
          </div>
        ) : (
          <form ref={form} noValidate onSubmit={submit}>
            <h2 id={ids.heading}>{heading}</h2>
            <p id={ids.intro} className="contact-dialog__intro">
              {intro}
            </p>

            {field(
              'name',
              'Name',
              <input
                {...a11y('name')}
                autoComplete="name"
                maxLength={CONTACT_LIMITS.name}
                value={values.name}
                onChange={(e) => update('name', e.target.value)}
              />,
            )}
            {field(
              'email',
              'Email',
              <input
                {...a11y('email')}
                type="email"
                autoComplete="email"
                maxLength={CONTACT_LIMITS.email}
                value={values.email}
                onChange={(e) => update('email', e.target.value)}
              />,
            )}
            {field(
              'phone',
              'Phone',
              <input
                {...a11y('phone')}
                type="tel"
                autoComplete="tel"
                maxLength={CONTACT_LIMITS.phone}
                value={values.phone}
                onChange={(e) => update('phone', e.target.value)}
              />,
              '(optional)',
            )}
            {field(
              'message',
              'What can we help with?',
              <textarea
                {...a11y('message')}
                rows={5}
                maxLength={CONTACT_LIMITS.message}
                value={values.message}
                onChange={(e) => update('message', e.target.value)}
              />,
            )}

            {/* Honeypot: invisible to people and skipped by keyboard and screen readers. */}
            <div className="contact-dialog__trap" aria-hidden="true">
              <label htmlFor={fieldId('website')}>Website</label>
              <input
                id={fieldId('website')}
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={values.website}
                onChange={(e) => update('website', e.target.value)}
              />
            </div>

            {status === 'failed' && (
              <p role="alert" className="contact-dialog__failed">
                Your message couldn&apos;t be sent. Please try again{phone ? `, or call us at ${phone}` : ''}.
              </p>
            )}

            <div className="contact-dialog__actions">
              <button type="submit" className="button" disabled={status === 'sending'}>
                {status === 'sending' ? 'Sending…' : 'Send message'}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  )
}
