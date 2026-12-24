const two = (n: number) => String(n).padStart(2, '0')

/** «14:08:42», of a group «14:08»; an event without a time says none. */
export const clock = (seconds: number, withSeconds = true): string => {
  if (!seconds) return ''
  const d = new Date(seconds * 1000)
  return [d.getHours(), d.getMinutes(), ...(withSeconds ? [d.getSeconds()] : [])].map(two).join(':')
}

/** The day too, for the hint. */
export const clockHint = (seconds: number): string =>
  seconds ? new Date(seconds * 1000).toLocaleString([], { dateStyle: 'medium', timeStyle: 'medium' }) : ''
