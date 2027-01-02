import { browserDateTime } from '@/shared/lib/formats/browser-time'
import { unixClock } from '@/shared/lib/formats/clock'

/** «14:08:42», of a group «14:08»; an event without a time says none. */
export const clock = (seconds: number, withSeconds = true): string =>
  unixClock(seconds, withSeconds ? 's' : 'min')

/** The day too, for the hint. */
export const clockHint = (seconds: number): string =>
  seconds ? browserDateTime(seconds * 1000, { dateStyle: 'medium', timeStyle: 'medium' }) : ''
