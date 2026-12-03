import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ContactRequest, OwnerApi } from './api'
import { AdminShell } from './AdminShell'

const newRequest = (id: string): ContactRequest => ({
  id,
  name: `Visitor ${id}`,
  email: `${id}@example.com`,
  message: 'Hello',
  status: 'new',
  submittedAt: '2026-12-02T15:00:00.000Z',
})

function fakeApi(newCount: number): OwnerApi {
  let unread = Array.from({ length: newCount }, (_, i) => newRequest(String(i)))
  return {
    listPosts: vi.fn(async () => []),
    createPost: vi.fn(),
    updatePost: vi.fn(),
    deletePost: vi.fn(),
    listTags: vi.fn(async () => []),
    createTag: vi.fn(),
    renameTag: vi.fn(),
    deleteTag: vi.fn(),
    uploadImage: vi.fn(),
    deleteImages: vi.fn(),
    imageUrl: vi.fn(),
    listContactRequests: vi.fn(async (status) => (status === 'new' ? unread : [])),
    setContactStatus: vi.fn(async (id, status) => {
      const found = unread.find((r) => r.id === id)!
      unread = unread.filter((r) => r.id !== id)
      return { ...found, status }
    }),
    deleteContactRequest: vi.fn(),
    getAlertSettings: vi.fn(async () => ({ emailAlertsEnabled: false, alertEmail: '' })),
    saveAlertSettings: vi.fn(),
  }
}

describe('AdminShell', () => {
  it('shows the number of new messages on the Inbox tab and updates it as messages are read', async () => {
    const user = userEvent.setup()
    render(<AdminShell api={fakeApi(2)} prepareImage={vi.fn()} onSignOut={() => {}} />)

    const inboxTab = await screen.findByRole('button', { name: 'Inbox, 2 new' })
    await user.click(inboxTab)
    await user.click(await screen.findByRole('button', { name: /Visitor 0/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Inbox, 1 new' })).toBeInTheDocument())
  })

  it('shows a plain Inbox tab when nothing is new', async () => {
    const api = fakeApi(0)
    render(<AdminShell api={api} prepareImage={vi.fn()} onSignOut={() => {}} />)
    await waitFor(() => expect(api.listContactRequests).toHaveBeenCalledWith('new'))
    expect(screen.getByRole('button', { name: 'Inbox' })).toBeInTheDocument()
  })
})
