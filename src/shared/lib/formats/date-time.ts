export type DateInput = Date | number | string | null | undefined

const DAY_MS = 86_400_000
const DAYS_PER_MONTH = 146_097 / 4800
const INVALID = 'Invalid date'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
]
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const pad = (value: number, length = 2) => String(value).padStart(length, '0')

// A number is milliseconds. A day without a clock is that day here, not in UTC
// as `new Date` reads it.
export const toDate = (input: DateInput): Date => {
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) return new Date(`${input}T00:00:00`)
  return new Date(input ?? NaN)
}

export const isValidDate = (date: Date): boolean => !Number.isNaN(date.getTime())

const PARTS: Record<string, (date: Date) => string> = {
  YYYY: (d) => pad(d.getFullYear(), 4),
  MMMM: (d) => MONTHS[d.getMonth()],
  MMM: (d) => MONTHS[d.getMonth()].slice(0, 3),
  MM: (d) => pad(d.getMonth() + 1),
  DD: (d) => pad(d.getDate()),
  D: (d) => String(d.getDate()),
  dddd: (d) => WEEKDAYS[d.getDay()],
  ddd: (d) => WEEKDAYS[d.getDay()].slice(0, 3),
  HH: (d) => pad(d.getHours()),
  mm: (d) => pad(d.getMinutes()),
  ss: (d) => pad(d.getSeconds()),
  SSS: (d) => pad(d.getMilliseconds(), 3)
}

/** Local time by a pattern: «DD.MM.YYYY HH:mm:ss», «HH:mm:ss.SSS», «dddd D MMMM». */
export const formatDate = (input: DateInput, pattern = 'DD.MM.YYYY HH:mm:ss'): string => {
  const date = toDate(input)
  if (!isValidDate(date)) return INVALID
  return pattern.replace(/YYYY|MMMM|MMM|MM|DD|D|dddd|ddd|HH|mm|ss|SSS/g, (part) => PARTS[part](date))
}

// The same clock `count` months later; the 31st becomes the last day of a
// shorter month.
const addMonths = (date: Date, count: number): Date => {
  // Setting the clock again would pick the other of two equal hours in autumn.
  if (!count) return date
  const next = new Date(date)
  next.setDate(1)
  next.setMonth(next.getMonth() + count)
  const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()
  next.setDate(Math.min(date.getDate(), lastDay))
  return next
}

// Whole months by the calendar, the rest in days.
const monthsAndDays = (from: Date, to: Date) => {
  let months = (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth()
  if (addMonths(from, months) > to) months -= 1
  return { months, days: (to.getTime() - addMonths(from, months).getTime()) / DAY_MS }
}

const distance = (from: Date, to: Date): string => {
  const rest = monthsAndDays(from, to)
  const exactDays = Math.round(rest.months * DAYS_PER_MONTH) + rest.days
  const exactMonths = rest.months + rest.days / DAYS_PER_MONTH

  if (Math.round(exactDays * 86_400) < 45) return 'a few seconds'
  const minutes = Math.round(exactDays * 1440)
  if (minutes <= 1) return 'a minute'
  if (minutes < 45) return `${minutes} minutes`
  const hours = Math.round(exactDays * 24)
  if (hours <= 1) return 'an hour'
  if (hours < 22) return `${hours} hours`
  const days = Math.round(exactDays)
  if (days <= 1) return 'a day'
  if (days < 26) return `${days} days`
  const months = Math.round(exactMonths)
  if (months <= 1) return 'a month'
  if (months < 11) return `${months} months`
  const years = Math.round(exactMonths / 12)
  return years <= 1 ? 'a year' : `${years} years`
}

/** «5 minutes ago», «in a day». */
export const fromNow = (input: DateInput): string => {
  const date = toDate(input)
  const now = new Date()
  if (!isValidDate(date)) return INVALID
  return date > now ? `in ${distance(now, date)}` : `${distance(date, now)} ago`
}

/** Midnights between two dates: 0 the same day, 1 the day before `to`. */
export const daysBetween = (from: Date, to: Date): number =>
  Math.round(
    (Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) -
      Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / DAY_MS
  )
