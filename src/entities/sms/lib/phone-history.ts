import { clock } from '@/shared/lib/formats/clock'
import { daysBetween, formatDate } from '@/shared/lib/formats/date-time'
import type { PhoneMessage } from './phone'

// The phone at the moment the SMS came: only what came before it.

const timeOf = (m: PhoneMessage) => m.date?.getTime() ?? 0

/** One row a sender, the open SMS first, then the newest. */
export const conversations = (current: PhoneMessage, earlier: PhoneMessage[]): PhoneMessage[] => {
  const seen = new Set([current.from])
  const rows = [current]
  for (const m of [...earlier].sort((a, b) => timeOf(b) - timeOf(a))) {
    if (seen.has(m.from)) continue
    seen.add(m.from)
    rows.push(m)
  }
  return rows
}

/** Earlier SMS of the same sender, the oldest first. */
export const threadBefore = (current: PhoneMessage, earlier: PhoneMessage[]): PhoneMessage[] =>
  earlier.filter((m) => m.from === current.from).sort((a, b) => timeOf(a) - timeOf(b))

const daysBefore = (date: Date, now: Date) =>
  daysBetween(date, now)

/** «18:21» today, «Yesterday», then the date. */
export const rowTime = (date: Date | null, now: Date | null): string => {
  if (!date) return ''
  const days = now ? daysBefore(date, now) : 0
  if (days === 0) return clock(date, 'min')
  return days === 1 ? 'Yesterday' : formatDate(date, 'D MMM')
}

/** «Today 18:21», «Yesterday 18:21», «20 Dec 18:21». */
export const threadTime = (date: Date | null, now: Date | null): string => {
  if (!date) return ''
  const days = now ? daysBefore(date, now) : 0
  const day = days === 0 ? 'Today' : days === 1 ? 'Yesterday' : formatDate(date, 'D MMM')
  return `${day} ${clock(date, 'min')}`
}
