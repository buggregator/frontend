import { daysBetween, formatDate, isValidDate } from './date-time'

/** «Today, 25 December», «Friday, 18 December», with the year when it is another one. */
export const dayLabel = (at: Date, now = new Date()): string => {
  const ago = daysBetween(at, now)
  const day = ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : formatDate(at, 'dddd')
  return `${day}, ${formatDate(at, at.getFullYear() === now.getFullYear() ? 'D MMMM' : 'D MMMM YYYY')}`
}

/**
 * What stands over each row of a list whose rows show only the clock: the day
 * where it changes, else ''. The first row needs none while it is of today.
 */
export const dayLabels = (times: Date[], now = new Date()): string[] => {
  let last = now.toDateString()
  return times.map((at) => {
    if (!isValidDate(at) || at.toDateString() === last) return ''
    last = at.toDateString()
    return dayLabel(at, now)
  })
}

/** A row of a list, or the day that begins under it. */
export type DayRow<T> = { key: string; item: T; day?: undefined } | { key: string; day: string; item?: undefined }

/** The items with the days between them, each a row of its own: a list that draws only a part measures both. */
export const withDays = <T>(items: T[], keyOf: (item: T) => string, timeOf: (item: T) => Date, now = new Date()): DayRow<T>[] => {
  const days = dayLabels(items.map(timeOf), now)
  return items.flatMap((item, i): DayRow<T>[] => {
    const key = keyOf(item)
    // By its first row: a list in another order may come to one day twice.
    return days[i] ? [{ key: `day-${key}`, day: days[i] }, { key, item }] : [{ key, item }]
  })
}
