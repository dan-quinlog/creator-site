import { useEffect, useId, useRef, useState } from 'react'
import type { ReactionEmote } from '../config/business'
import { topReactions, totalReactions, type ReactionCounts } from '../lib/reactions'
import './ReactionBar.css'

interface ReactionBarProps {
  emotes: ReactionEmote[]
  counts: ReactionCounts
  /** The current visitor's reaction on this post, if any. */
  myReaction: string | null
  /** Called with the chosen emote id, or null to remove the reaction. */
  onReact: (emoteId: string | null) => void
  postTitle: string
}

/** Delay before a hover-opened tray closes, so the pointer can travel into it. */
export const HOVER_CLOSE_DELAY_MS = 250

function EmoteIcon({ emote }: { emote: ReactionEmote }) {
  return emote.image ? (
    <img className="emote" src={emote.image} alt="" width={28} height={28} />
  ) : (
    <span className="emote" aria-hidden="true">
      {emote.emoji}
    </span>
  )
}

/**
 * Facebook-style reactions: the counter is the control. Hovering it (mouse) expands the emote
 * tray; tapping or pressing Enter/Space toggles it. Escape and outside clicks close it.
 */
export function ReactionBar({ emotes, counts, myReaction, onReact, postTitle }: ReactionBarProps) {
  // 'hover' trays never take focus; 'click' trays move focus inside for keyboard users.
  const [openedBy, setOpenedBy] = useState<'hover' | 'click' | null>(null)
  const open = openedBy !== null
  const trayId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const counterRef = useRef<HTMLButtonElement>(null)
  const trayRef = useRef<HTMLDivElement>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const lastPointer = useRef<string>('')

  const mine = emotes.find((e) => e.id === myReaction)
  const total = totalReactions(counts, emotes)
  // Keep the visitor's own emote visible in the stack.
  const top = topReactions(counts, emotes)
  const stack = mine && !top.includes(mine) ? [...top.slice(0, 2), mine] : top
  const breakdown = emotes
    .filter((e) => (counts[e.id] ?? 0) > 0)
    .map((e) => `${e.label} ${counts[e.id]}`)
    .join(', ')

  const cancelClose = () => clearTimeout(closeTimer.current)
  useEffect(() => cancelClose, [])

  useEffect(() => {
    if (!open) return
    if (openedBy === 'click') {
      const selected = trayRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
      ;(selected ?? trayRef.current?.querySelector<HTMLButtonElement>('button'))?.focus()
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpenedBy(null)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open, openedBy])

  const close = (returnFocus: boolean) => {
    cancelClose()
    setOpenedBy(null)
    if (returnFocus) counterRef.current?.focus()
  }

  const choose = (emoteId: string) => {
    onReact(emoteId === myReaction ? null : emoteId)
    close(openedBy === 'click')
  }

  return (
    <div className="reactions">
      <div
        ref={rootRef}
        className="reactions__anchor"
        onPointerEnter={(e) => {
          if (e.pointerType !== 'mouse') return
          cancelClose()
          if (!open) setOpenedBy('hover')
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== 'mouse' || openedBy !== 'hover') return
          closeTimer.current = setTimeout(() => setOpenedBy(null), HOVER_CLOSE_DELAY_MS)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && open) close(true)
        }}
      >
        {open && (
          <div
            ref={trayRef}
            id={trayId}
            role="group"
            aria-label={`Reactions for ${postTitle}`}
            className="reactions__tray"
          >
            {emotes.map((e) => (
              <button
                key={e.id}
                type="button"
                className="reactions__option"
                aria-pressed={e.id === myReaction}
                aria-label={e.label}
                title={e.label}
                onClick={() => choose(e.id)}
              >
                <EmoteIcon emote={e} />
              </button>
            ))}
          </div>
        )}

        <button
          ref={counterRef}
          type="button"
          className={`reactions__counter${mine ? ' is-active' : ''}`}
          aria-expanded={open}
          aria-controls={trayId}
          onPointerDown={(e) => {
            lastPointer.current = e.pointerType
          }}
          onClick={() => {
            // A mouse click on a hover-opened tray keeps it open instead of toggling it shut.
            if (openedBy === 'hover' && lastPointer.current === 'mouse') return setOpenedBy('click')
            lastPointer.current = ''
            if (open) close(false)
            else setOpenedBy('click')
          }}
        >
          <span className={`reactions__stack${total === 0 ? ' is-empty' : ''}`} aria-hidden="true">
            {(stack.length > 0 ? stack : emotes.slice(0, 3)).map((e) => (
              <EmoteIcon key={e.id} emote={e} />
            ))}
          </span>
          {total === 0 ? (
            <span className="reactions__hint" aria-hidden="true">
              Be the first to react
            </span>
          ) : (
            <span aria-hidden="true">{total}</span>
          )}
          <span className="visually-hidden">
            {total === 0
              ? `No reactions yet. React to ${postTitle}`
              : `${total} ${total === 1 ? 'reaction' : 'reactions'}: ${breakdown}.`}
            {mine && ` Your reaction: ${mine.label}.`}
          </span>
        </button>
      </div>
    </div>
  )
}
