import { daysBetween, formatDate, isValidDate, toDate, type DateInput } from './date-time'

// The time of an event in a list, in the time zone of the browser. How the day
// of another date is written differs by section: `day` of `clockOrDay`.

const PATTERNS = { min: 'HH:mm', s: 'HH:mm:ss', ms: 'HH:mm:ss.SSS' }
export type ClockPrecision = keyof typeof PATTERNS

/** «14:02:11», «14:02», «14:02:11.482»; '' without a time. */
export const clock = (at: DateInput, precision: ClockPrecision = 's'): string => {
  const date = toDate(at)
  return isValidDate(date) ? formatDate(date, PATTERNS[precision]) : ''
}

/** The same of the seconds an event carries; it has none when they are 0. */
export const unixClock = (seconds: number | null | undefined, precision?: ClockPrecision): string =>
  seconds ? clock(seconds * 1000, precision) : ''

/** The clock of today, with the day before it for another date: «25 Dec 14:02:11». */
export const clockOrDay = (at: DateInput, now = new Date(), day = 'D MMM'): string => {
  const date = toDate(at)
  if (!isValidDate(date)) return ''
  return daysBetween(date, now) === 0 ? clock(date) : `${formatDate(date, day)} ${clock(date)}`
}
