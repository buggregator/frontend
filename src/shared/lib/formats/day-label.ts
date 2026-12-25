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
