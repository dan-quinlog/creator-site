import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { ContactInput } from '../lib/contact'
import { ContactDialog } from './ContactDialog'

type Submit = (input: ContactInput & { website?: string }) => Promise<void>

function setup(onSubmit: Submit = vi.fn(async () => {})) {
  function Harness() {
    const [open, setOpen] = useState(true)
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Open
        </button>
        <ContactDialog
          open={open}
          onClose={() => setOpen(false)}
          onSubmit={onSubmit}
          heading="Start your project"
          intro="Tell us about it."
          successText="We will reply soon."
          phone="(555) 555-0100"
        />
      </>
    )
  }
  render(<Harness />)
  return { onSubmit, user: userEvent.setup() }
}

const dialog = () => screen.queryByRole('dialog')

async function fill(user: ReturnType<typeof userEvent.setup>, values: Partial<Record<'Name' | 'Email' | 'Phone' | 'Message', string>>) {
  for (const [label, value] of Object.entries(values)) {
    const field = screen.getByLabelText(label === 'Message' ? 'What can we help with?' : new RegExp(`^${label}`))
    await user.clear(field)
    if (value) await user.type(field, value)
  }
}

describe('ContactDialog', () => {
  it('opens as a labelled dialog with the form', () => {
    setup()
    expect(screen.getByRole('dialog', { name: 'Start your project' })).toHaveAccessibleDescription('Tell us about it.')
    expect(screen.getByLabelText('Name')).toBeInTheDocument()
    expect(screen.getByLabelText(/Phone/)).toBeInTheDocument()
  })

  it('sends a valid request, trimmed, and thanks the visitor by name', async () => {
    const { onSubmit, user } = setup()
    await fill(user, { Name: ' Billy ', Email: 'billy@example.com', Message: 'Need a gate welded.' })
    await user.click(screen.getByRole('button', { name: 'Send message' }))

    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Billy',
      email: 'billy@example.com',
      message: 'Need a gate welded.',
      website: '',
    })
    expect(await screen.findByRole('heading', { name: 'Thanks, Billy!' })).toBeInTheDocument()
    expect(dialog()).toHaveTextContent('We will reply soon.')
  })

  it('shows field errors, focuses the first one, and clears them as they are fixed', async () => {
    const { onSubmit, user } = setup()
    await fill(user, { Email: 'billy@', Phone: '12' })
    await user.click(screen.getByRole('button', { name: 'Send message' }))

    expect(onSubmit).not.toHaveBeenCalled()
    const name = screen.getByLabelText('Name')
    expect(name).toHaveFocus()
    expect(name).toHaveAttribute('aria-invalid', 'true')
    expect(name).toHaveAccessibleDescription('Please enter your name.')
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(/valid email/)
    expect(screen.getByLabelText(/Phone/)).toHaveAccessibleDescription(/valid phone/)
    expect(screen.getByLabelText('What can we help with?')).toHaveAccessibleDescription(/tell us/i)

    await user.type(name, 'Billy')
    expect(name).not.toHaveAttribute('aria-invalid')
    expect(screen.queryByText('Please enter your name.')).not.toBeInTheDocument()
  })

  it('keeps the message and offers the phone number if sending fails', async () => {
    const onSubmit = vi.fn<Submit>().mockRejectedValueOnce(new Error('Network')).mockResolvedValueOnce()
    const { user } = setup(onSubmit)
    await fill(user, { Name: 'Billy', Email: 'billy@example.com', Message: 'Gate' })
    await user.click(screen.getByRole('button', { name: 'Send message' }))

    expect(await screen.findByRole('alert')).toHaveTextContent("couldn't be sent. Please try again, or call us at (555) 555-0100.")
    expect(screen.getByLabelText('What can we help with?')).toHaveValue('Gate')

    await user.click(screen.getByRole('button', { name: 'Send message' }))
    expect(await screen.findByRole('heading', { name: 'Thanks, Billy!' })).toBeInTheDocument()
  })

  it('disables the button while sending', async () => {
    let finish: () => void = () => {}
    const { user } = setup(() => new Promise<void>((resolve) => (finish = resolve)))
    await fill(user, { Name: 'Billy', Email: 'billy@example.com', Message: 'Gate' })
    await user.click(screen.getByRole('button', { name: 'Send message' }))
    expect(screen.getByRole('button', { name: 'Sending…' })).toBeDisabled()
    finish()
    expect(await screen.findByRole('heading', { name: 'Thanks, Billy!' })).toBeInTheDocument()
  })

  it('keeps a draft when closed by accident, and starts fresh after a successful send', async () => {
    const { user } = setup()
    await fill(user, { Name: 'Billy' })
    await user.keyboard('{Escape}')
    expect(dialog()).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.getByLabelText('Name')).toHaveValue('Billy')

    await fill(user, { Email: 'billy@example.com', Message: 'Gate' })
    await user.click(screen.getByRole('button', { name: 'Send message' }))
    await screen.findByRole('heading', { name: 'Thanks, Billy!' })
    await user.click(screen.getAllByRole('button', { name: 'Close' })[1])

    await user.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.getByLabelText('Name')).toHaveValue('')
  })

  it('closes with the × button', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(dialog()).not.toBeInTheDocument()
  })

  it('passes a filled honeypot through so the server can drop it', async () => {
    const { onSubmit, user } = setup()
    await fill(user, { Name: 'Bot', Email: 'bot@example.com', Message: 'Spam' })
    const trap = document.querySelector<HTMLInputElement>('input[name="website"]')!
    expect(trap).toHaveAttribute('tabindex', '-1')
    expect(trap.closest('[aria-hidden="true"]')).not.toBeNull()
    await user.type(trap, 'http://spam.test')
    await user.click(screen.getByRole('button', { name: 'Send message' }))
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ website: 'http://spam.test' }))
  })
})
