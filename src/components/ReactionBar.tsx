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

function EmoteIcon({ emote }: { emote: ReactionEmote }) {
  return emote.image ? (
    <img className="emote" src={emote.image} alt="" width={28} height={28} />
  ) : (
    <span className="emote" aria-hidden="true">
      {emote.emoji}
    </span>
  )
}

export function ReactionBar({ emotes, counts, myReaction, onReact, postTitle }: ReactionBarProps) {
  const [open, setOpen] = useState(false)
  const trayId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const trayRef = useRef<HTMLDivElement>(null)

  const mine = emotes.find((e) => e.id === myReaction)
  const total = totalReactions(counts, emotes)
  const top = topReactions(counts, emotes)
  const breakdown = emotes
    .filter((e) => (counts[e.id] ?? 0) > 0)
    .map((e) => `${e.label} ${counts[e.id]}`)
    .join(', ')

  // Move focus into the tray when it opens (selected emote first), and close on outside click.
  useEffect(() => {
    if (!open) return
    const buttons = trayRef.current?.querySelectorAll<HTMLButtonElement>('button')
    const selected = trayRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
    ;(selected ?? buttons?.[0])?.focus()

    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  const choose = (emoteId: string) => {
    onReact(emoteId === myReaction ? null : emoteId)
    setOpen(false)
    triggerRef.current?.focus()
  }

  return (
    <div
      ref={rootRef}
      className="reactions"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false)
          triggerRef.current?.focus()
        }
      }}
    >
      <div className="reactions__summary">
        {total === 0 ? (
          <span className="reactions__empty">Be the first to react</span>
        ) : (
          <>
            <span className="reactions__top" aria-hidden="true">
              {top.map((e) => (
                <EmoteIcon key={e.id} emote={e} />
              ))}
            </span>
            <span aria-hidden="true">{total}</span>
            <span className="visually-hidden">
              {total} {total === 1 ? 'reaction' : 'reactions'}: {breakdown}
            </span>
          </>
        )}
      </div>

      <div className="reactions__picker">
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
          ref={triggerRef}
          type="button"
          className={`reactions__trigger${mine ? ' is-active' : ''}`}
          aria-expanded={open}
          aria-controls={trayId}
          onClick={() => setOpen((o) => !o)}
        >
          {mine ? (
            <>
              <EmoteIcon emote={mine} />
              <span>{mine.label}</span>
            </>
          ) : (
            <span>React</span>
          )}
        </button>
      </div>
    </div>
  )
}
