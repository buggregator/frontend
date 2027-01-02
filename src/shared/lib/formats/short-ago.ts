// How long ago in short words, for tables and notes; `fromNow` is the long
// form. `now` is given: the page that shows it ticks.

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const shortDistance = (ms: number, round: (n: number) => number, daysFrom: number) => {
  if (ms < HOUR) return `${Math.max(1, round(ms / MINUTE))} min`
  return ms < daysFrom ? `${round(ms / HOUR)} h` : `${round(ms / DAY)} d`
}

const momentOf = (iso: string | null | undefined) => (iso ? Date.parse(iso) : NaN)

/** «2 min ago», «in 3 min», «just now»: to the nearest, days after two of them. */
export const formatRelative = (iso: string | null | undefined, now: number): string => {
  const diff = momentOf(iso) - now
  if (Number.isNaN(diff)) return ''
  const abs = Math.abs(diff)
  if (abs < 45_000) return diff <= 0 ? 'just now' : 'in a moment'
  const text = shortDistance(abs, Math.round, 2 * DAY)
  return diff < 0 ? `${text} ago` : `in ${text}`
}

/** «5 min ago», «3 h ago»: only what has passed in full. */
export const timeAgo = (iso: string | null | undefined, now: number): string => {
  const passed = now - momentOf(iso)
  if (Number.isNaN(passed)) return ''
  return passed < MINUTE ? 'just now' : `${shortDistance(passed, Math.floor, DAY)} ago`
}
