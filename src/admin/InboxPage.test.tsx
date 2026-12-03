import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ContactRequest, ContactStatus, OwnerApi } from './api'
import { InboxPage } from './InboxPage'

type InboxApi = Pick<OwnerApi, 'listContactRequests' | 'setContactStatus' | 'deleteContactRequest'>

const request = (overrides: Partial<ContactRequest>): ContactRequest => ({
  id: 'r',
  name: 'Billy',
  email: 'billy@example.com',
  message: 'Need a gate.',
  status: 'new',
  submittedAt: '2026-12-02T15:00:00.000Z',
  ...overrides,
})

/** Stateful fake: status changes move messages between tabs, like the real backend. */
function setup(initial: ContactRequest[], overrides: Partial<InboxApi> = {}) {
  const store = new Map(initial.map((r) => [r.id, r]))
  const api: InboxApi = {
    listContactRequests: vi.fn(async (status: ContactStatus) =>
      [...store.values()].filter((r) => r.status === status).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
    ),
    setContactStatus: vi.fn(async (id: string, status: ContactStatus) => {
      const updated = { ...store.get(id)!, status }
      store.set(id, updated)
      return updated
    }),
    deleteContactRequest: vi.fn(async (id: string) => void store.delete(id)),
    ...overrides,
  }
  const onChanged = vi.fn()
  render(<InboxPage api={api} businessName="Fern & Stone" onChanged={onChanged} />)
  return { api, onChanged, store, user: userEvent.setup() }
}

const list = (label: string) => screen.findByRole('list', { name: `${label} messages` })
const names = (el: HTMLElement) => within(el).getAllByRole('listitem').map((li) => li.querySelector('.inbox__from')?.textContent)

describe('InboxPage', () => {
  it('lists new messages newest first with a New badge and preview', async () => {
    setup([
      request({ id: 'a', name: 'Older', submittedAt: '2026-12-01T10:00:00.000Z' }),
      request({ id: 'b', name: 'Newer', message: 'Deck quote please', submittedAt: '2026-12-02T10:00:00.000Z' }),
    ])
    const inbox = await list('New')
    expect(names(inbox)).toEqual(['NewNewer', 'NewOlder'])
    expect(inbox).toHaveTextContent('Deck quote please')
  })

  it('opens a message, shows contact details, and marks it read', async () => {
    const { api, onChanged, user } = setup([request({ id: 'a', phone: '(555) 123-4567', message: 'Line one\nLine two' })])
    await user.click(within(await list('New')).getByRole('button', { name: /Billy/ }))

    expect(screen.getByRole('link', { name: 'billy@example.com' })).toHaveAttribute('href', 'mailto:billy@example.com')
    expect(screen.getByRole('link', { name: '(555) 123-4567' })).toHaveAttribute('href', 'tel:5551234567')
    expect(screen.getByRole('link', { name: 'Reply by email' })).toHaveAttribute(
      'href',
      'mailto:billy@example.com?subject=Re%3A%20your%20message%20to%20Fern%20%26%20Stone',
    )
    expect(api.setContactStatus).toHaveBeenCalledWith('a', 'read')
    await waitFor(() => expect(onChanged).toHaveBeenCalled())
    // Still visible in the New tab, but no longer flagged new.
    expect(screen.queryByText('New', { selector: '.inbox__badge' })).not.toBeInTheDocument()
  })

  it('puts the message back if marking it read fails', async () => {
    const { user } = setup([request({ id: 'a' })], {
      setContactStatus: vi.fn(async () => {
        throw new Error('Network')
      }),
    })
    await user.click(within(await list('New')).getByRole('button', { name: /Billy/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be marked as read')
    expect(screen.getByText('New', { selector: '.inbox__badge' })).toBeInTheDocument()
  })

  it('archives, then moves a message back from the archive', async () => {
    const { onChanged, user } = setup([request({ id: 'a', status: 'read' })])
    await user.click(screen.getByRole('button', { name: 'Read' }))
    await user.click(within(await list('Read')).getByRole('button', { name: /Billy/ }))
    await user.click(screen.getByRole('button', { name: 'Archive' }))
    expect(screen.getByRole('status')).toHaveTextContent('Archived.')
    expect(screen.getByText('No read messages.')).toBeInTheDocument()
    expect(onChanged).toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Archived' }))
    await user.click(within(await list('Archived')).getByRole('button', { name: /Billy/ }))
    await user.click(screen.getByRole('button', { name: 'Move back to inbox' }))
    expect(screen.getByText('Nothing archived.')).toBeInTheDocument()
  })

  it('marks a read message as new again', async () => {
    const { api, user } = setup([request({ id: 'a', status: 'read' })])
    await user.click(screen.getByRole('button', { name: 'Read' }))
    await user.click(within(await list('Read')).getByRole('button', { name: /Billy/ }))
    await user.click(screen.getByRole('button', { name: 'Mark as new' }))
    expect(api.setContactStatus).toHaveBeenCalledWith('a', 'new')
    expect(screen.getByText('No read messages.')).toBeInTheDocument()
  })

  it('confirms before deleting', async () => {
    const { api, user } = setup([request({ id: 'a' })])
    await user.click(within(await list('New')).getByRole('button', { name: /Billy/ }))
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(screen.getByRole('group', { name: 'Confirm deleting the message from Billy' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete message' }))
    expect(api.deleteContactRequest).toHaveBeenCalledWith('a')
    expect(screen.getByRole('status')).toHaveTextContent('Deleted the message from Billy.')
    expect(screen.getByText('No new messages.')).toBeInTheDocument()
  })

  it('shows load errors', async () => {
    setup([], {
      listContactRequests: vi.fn(async () => {
        throw new Error('Loading messages failed: Network error')
      }),
    })
    expect(await screen.findByRole('alert')).toHaveTextContent('Network error')
  })
})
