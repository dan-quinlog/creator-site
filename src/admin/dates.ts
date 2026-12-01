/** Local calendar date (YYYY-MM-DD) for a date input. */
export function toDateInput(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/**
 * Convert a date input back to an ISO timestamp for publishedAt.
 *  - Same date as before: keep the original timestamp, so the post keeps its place in the feed.
 *  - Today: use the current time, so a new post lands at the top of today's posts.
 *  - Another date: noon local time on that day, which shows as that date in any US timezone.
 */
export function fromDateInput(date: string, original?: string, now: Date = new Date()): string {
  if (original && toDateInput(original) === date) return original
  if (date === toDateInput(now.toISOString())) return now.toISOString()
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d, 12, 0, 0).toISOString()
}
