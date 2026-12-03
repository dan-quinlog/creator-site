import { describe, expect, it } from 'vitest'
import { fromDateInput, toDateInput } from './dates'

describe('dates', () => {
  const now = new Date(2026, 11, 1, 15, 30) // Dec 1 2026, 3:30 pm local

  it('round-trips a local date', () => {
    const iso = new Date(2026, 4, 9, 12).toISOString()
    expect(toDateInput(iso)).toBe('2026-05-09')
  })

  it('keeps the original timestamp when the date is unchanged', () => {
    const original = new Date(2026, 4, 9, 8, 15).toISOString()
    expect(fromDateInput('2026-05-09', original, now)).toBe(original)
  })

  it('uses the current time for today', () => {
    expect(fromDateInput('2026-12-01', undefined, now)).toBe(now.toISOString())
  })

  it('uses noon local time for other days', () => {
    const iso = fromDateInput('2025-07-04', undefined, now)
    const d = new Date(iso)
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2025, 6, 4, 12])
  })
})
