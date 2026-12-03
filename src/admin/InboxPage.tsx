import { useEffect, useState } from 'react'
import type { ContactRequest, ContactStatus, OwnerApi } from './api'

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' })

const TABS: { status: ContactStatus; label: string; empty: string }[] = [
  { status: 'new', label: 'New', empty: 'No new messages.' },
  { status: 'read', label: 'Read', empty: 'No read messages.' },
  { status: 'archived', label: 'Archived', empty: 'Nothing archived.' },
]

interface InboxPageProps {
  api: Pick<OwnerApi, 'listContactRequests' | 'setContactStatus' | 'deleteContactRequest'>
  businessName: string
  /** Called after anything that may change the number of new messages. */
  onChanged: () => void
}

export function InboxPage({ api, businessName, onChanged }: InboxPageProps) {
  const [tab, setTab] = useState<ContactStatus>('new')
  const [requests, setRequests] = useState<ContactRequest[] | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    api.listContactRequests(tab).then(
      (loaded) => {
        if (!cancelled) setRequests(loaded)
      },
      (e: unknown) => {
        if (cancelled) return
        setError(e instanceof Error ? e.message : 'Messages could not be loaded.')
        setRequests([])
      },
    )
    return () => {
      cancelled = true
    }
  }, [api, tab])

  const switchTab = (next: ContactStatus) => {
    if (next === tab) return
    setRequests(null)
    setOpenId(null)
    setError(null)
    setNotice(null)
    setTab(next)
  }

  const replace = (updated: ContactRequest) =>
    setRequests((rs) => rs?.map((r) => (r.id === updated.id ? updated : r)) ?? null)

  /** Change status; the message leaves the list unless it still belongs to this tab. */
  const move = async (request: ContactRequest, status: ContactStatus, message: string) => {
    setError(null)
    try {
      await api.setContactStatus(request.id, status)
      if (status === tab) replace({ ...request, status })
      else setRequests((rs) => rs?.filter((r) => r.id !== request.id) ?? null)
      setNotice(message)
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The message could not be updated.')
    }
  }

  const open = (request: ContactRequest) => {
    if (openId === request.id) return setOpenId(null)
    setOpenId(request.id)
    setNotice(null)
    // Opening a new message marks it read, but it stays in view until you switch tabs.
    if (request.status === 'new') {
      replace({ ...request, status: 'read' })
      api.setContactStatus(request.id, 'read').then(onChanged, () => {
        replace(request)
        setError('The message could not be marked as read.')
      })
    }
  }

  const remove = async (request: ContactRequest) => {
    setError(null)
    try {
      await api.deleteContactRequest(request.id)
      setRequests((rs) => rs?.filter((r) => r.id !== request.id) ?? null)
      setConfirmingDelete(null)
      setNotice(`Deleted the message from ${request.name}.`)
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The message could not be deleted.')
    }
  }

  const current = TABS.find((t) => t.status === tab)!

  return (
    <section className="admin-section" aria-labelledby="inbox-heading">
      <h2 id="inbox-heading">Inbox</h2>
      <p className="admin-hint">Messages from your site&apos;s contact form, newest first.</p>

      <div className="admin-tabs" role="group" aria-label="Message status">
        {TABS.map((t) => (
          <button
            key={t.status}
            type="button"
            className="admin-tab"
            aria-pressed={tab === t.status}
            onClick={() => switchTab(t.status)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice && (
        <p role="status" className="admin-notice">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="admin-error">
          {error}
        </p>
      )}

      {requests === null ? (
        <p className="admin-empty">Loading…</p>
      ) : requests.length === 0 ? (
        <p className="admin-empty">{current.empty}</p>
      ) : (
        <ul className="admin-list inbox" aria-label={`${current.label} messages`}>
          {requests.map((r) => {
            const isOpen = openId === r.id
            const detailsId = `message-${r.id}`
            return (
              <li key={r.id} className={`inbox__item${r.status === 'new' ? ' inbox__item--new' : ''}`}>
                <button
                  type="button"
                  className="inbox__summary"
                  aria-expanded={isOpen}
                  aria-controls={detailsId}
                  onClick={() => open(r)}
                >
                  <span className="inbox__from">
                    {r.status === 'new' && <span className="inbox__badge">New</span>}
                    {r.name}
                  </span>
                  <time className="inbox__date" dateTime={r.submittedAt}>
                    {dateFormat.format(new Date(r.submittedAt))}
                  </time>
                  <span className="inbox__preview">{r.message}</span>
                </button>

                {isOpen && (
                  <div id={detailsId} className="inbox__details">
                    <p className="inbox__contact">
                      <a href={`mailto:${r.email}`}>{r.email}</a>
                      {r.phone && (
                        <>
                          {' · '}
                          <a href={`tel:${r.phone.replace(/[^\d+]/g, '')}`}>{r.phone}</a>
                        </>
                      )}
                    </p>
                    <p className="inbox__message">{r.message}</p>

                    {confirmingDelete === r.id ? (
                      <div className="admin-confirm" role="group" aria-label={`Confirm deleting the message from ${r.name}`}>
                        <span>Delete this message? This can&apos;t be undone.</span>
                        <button type="button" className="button button--danger" onClick={() => void remove(r)}>
                          Delete message
                        </button>
                        <button type="button" className="admin-link" onClick={() => setConfirmingDelete(null)}>
                          Keep it
                        </button>
                      </div>
                    ) : (
                      <div className="inbox__actions">
                        <a
                          className="button"
                          href={`mailto:${r.email}?subject=${encodeURIComponent(`Re: your message to ${businessName}`)}`}
                        >
                          Reply by email
                        </a>
                        {r.status === 'archived' ? (
                          <button type="button" className="admin-link" onClick={() => void move(r, 'read', 'Moved back to Read.')}>
                            Move back to inbox
                          </button>
                        ) : (
                          <>
                            <button type="button" className="admin-link" onClick={() => void move(r, 'archived', 'Archived.')}>
                              Archive
                            </button>
                            {r.status === 'read' && (
                              <button type="button" className="admin-link" onClick={() => void move(r, 'new', 'Marked as new.')}>
                                Mark as new
                              </button>
                            )}
                          </>
                        )}
                        <button
                          type="button"
                          className="admin-link admin-link--danger"
                          onClick={() => setConfirmingDelete(r.id)}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
