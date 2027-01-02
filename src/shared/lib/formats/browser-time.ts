import { isValidDate, toDate, type DateInput } from './date-time'

// Times as the browser of the person writes them, by its language. The lists
// elsewhere have one look for everybody: `clock`.

const text = (at: DateInput, write: (date: Date) => string) => {
  const date = toDate(at)
  return isValidDate(date) ? write(date) : ''
}

/** «14:02:11» of a browser in English, «14.02.11» in Finnish. */
export const browserClock = (at: DateInput): string =>
  text(at, (date) => date.toLocaleTimeString([], { hour12: false }))

/** The same of the seconds an event carries; it has none when they are 0. */
export const browserUnixClock = (seconds: number | null | undefined): string =>
  seconds ? browserClock(seconds * 1000) : ''

/** The day and the clock, for a hint: «12/25/2026, 2:02:11 PM». */
export const browserDateTime = (at: DateInput, options?: Intl.DateTimeFormatOptions): string =>
  text(at, (date) => date.toLocaleString([], options))
