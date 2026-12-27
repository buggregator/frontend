import type { SMTP, SMTPCalendar, SMTPCalendarAttendee, SMTPUser } from '../types'
import { attendeeStatusLabel, hasOffset, inviteState, parseLocal } from './smtp-parts'

// Where the event of an invite stands in a calendar (design #13593). Days and
// hours are those of the clock `formatInviteWhen` shows: the viewer's when the
// zone is known, else the sender's. A day is a Date at 00:00 UTC, whatever
// that clock: only its UTC fields are read.

const HOUR = 3_600_000
const DAY = 24 * HOUR

export type CalendarView = 'day' | 'week' | 'month'

// viewer: turned to the clock of the person who looks; sender: the zone is not
// known here; any: no zone is named, or whole days.
export type CalendarClock = 'viewer' | 'sender' | 'any'

export type CalendarPlace = {
  day: Date
  // How many days it touches.
  days: number
  // Hours from midnight. Null: whole days, or past midnight: a bar over the hours.
  from: number | null
  // Null: the invite has no end.
  to: number | null
  allDay: boolean
  clock: CalendarClock
  // «CET»; the sender's name of a zone that is not known; '' without one.
  zone: string
}

const midnight = (at: Date) => new Date(Math.floor(at.getTime() / DAY) * DAY)
export const addDays = (day: Date, count: number) => new Date(day.getTime() + count * DAY)
const hoursOf = (at: Date) => (at.getTime() - midnight(at).getTime()) / HOUR

const readMoment = (value: string | undefined) => {
  const at = value ? new Date(value) : null
  return at && !Number.isNaN(at.getTime()) ? at : null
}

// The moment as a clock in `timeZone` shows it, in the UTC fields.
const onClock = (at: Date, timeZone: string) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23'
  }).formatToParts(at)
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value)
  return new Date(Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute')))
}

const zoneName = (at: Date, timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone, timeZoneName: 'short' })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName')?.value ?? ''

const viewerZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

const wholeDays = (calendar: SMTPCalendar): CalendarPlace | null => {
  const day = parseLocal(calendar.start ?? '')
  if (!day) return null
  // The end date of iCalendar is the day after the last one.
  const end = parseLocal(calendar.end ?? '')
  const days = end ? Math.max(1, Math.round((end.getTime() - day.getTime()) / DAY)) : 1
  return { day: midnight(day), days, from: null, to: null, allDay: true, clock: 'any', zone: '' }
}

type Times = Pick<CalendarPlace, 'clock' | 'zone'> & { start: Date; end: Date | null }

const timesOf = (calendar: SMTPCalendar, timeZone: string): Times | null => {
  const { start = '', end, tz } = calendar
  if (!hasOffset(start)) {
    const at = parseLocal(start)
    return at && { start: at, end: parseLocal(end ?? ''), clock: tz ? 'sender' : 'any', zone: tz ?? '' }
  }
  const at = readMoment(start)
  if (!at) return null
  const until = readMoment(end)
  return {
    start: onClock(at, timeZone),
    end: until && onClock(until, timeZone),
    clock: 'viewer',
    zone: zoneName(at, timeZone)
  }
}

/** Null: the invite has no date a calendar could read. */
export const calendarPlace = (calendar: SMTPCalendar, timeZone = viewerZone()): CalendarPlace | null => {
  if (calendar.all_day) return wholeDays(calendar)
  const times = timesOf(calendar, timeZone)
  if (!times) return null

  const { start, clock, zone } = times
  const end = times.end && times.end > start ? times.end : null
  const day = midnight(start)
  // An event until 00:00 does not touch the next day.
  const last = end ? midnight(new Date(end.getTime() - 1)) : day
  const days = Math.round((last.getTime() - day.getTime()) / DAY) + 1
  const from = days > 1 ? null : hoursOf(start)
  const to = days > 1 || !end ? null : (end.getTime() - day.getTime()) / HOUR
  return { day, days, from, to, allDay: false, clock, zone }
}

/** Monday to Sunday around the day. */
export const weekOf = (day: Date): Date[] => {
  const monday = addDays(day, -((day.getUTCDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

/** The whole weeks of its month. */
export const monthOf = (day: Date): Date[] => {
  const first = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 1))
  const last = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 0))
  const [from] = weekOf(first)
  const count = Math.ceil(((last.getTime() - from.getTime()) / DAY + 1) / 7) * 7
  return Array.from({ length: count }, (_, i) => addDays(from, i))
}

export const isOnDay = ({ day, days }: CalendarPlace, other: Date) =>
  other >= day && other < addDays(day, days)

const DEFAULT_START = 9

/** The hours to draw: one before the event, at least `rows`, all of the event. */
export const hoursAround = ({ from, to }: Pick<CalendarPlace, 'from' | 'to'>, rows: number) => {
  const wanted = from === null ? DEFAULT_START : Math.max(0, Math.floor(from) - 1)
  const until = Math.min(24, Math.ceil(to ?? from ?? 0) + 1)
  const count = Math.min(24, Math.max(rows, until - wanted))
  return { first: Math.min(wanted, 24 - count), count }
}

export const clockText = (hours: number) => {
  const minutes = Math.round(hours * 60) % (24 * 60)
  return [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, '0')).join(':')
}

export const placeTime = ({ from, to }: Pick<CalendarPlace, 'from' | 'to'>) =>
  from === null ? '' : [from, to].filter((h): h is number => h !== null).map(clockText).join(' – ')

const inUtc = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' })
const MONTH_YEAR = inUtc({ month: 'long', year: 'numeric' })
const MONTH_SHORT = inUtc({ month: 'short' })
const WEEKDAY = inUtc({ weekday: 'short' })

export const monthTitle = (day: Date) => MONTH_YEAR.format(day)
export const monthShort = (day: Date) => MONTH_SHORT.format(day).slice(0, 3)
export const weekdayShort = (day: Date) => WEEKDAY.format(day)

// ---- Whose calendar it is, and their answer --------------------------------

const same = (a?: string, b?: string) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase()

export type Receiver = {
  name: string
  // '' when nobody of the receivers is among the guests.
  status: string
  isOrganizer: boolean
}

/** Who gets the mail: the first receiver the invite knows, else the first one. */
export const inviteReceiver = (calendar: SMTPCalendar, to: SMTPUser[] = []): Receiver | null => {
  const guestOf = (user: SMTPUser): SMTPCalendarAttendee | undefined =>
    calendar.attendees?.find((guest) => same(guest.email, user.email))
  const user = to.find(guestOf) ?? to.find((u) => same(calendar.organizer?.email, u.email)) ?? to[0]
  if (!user) return null
  const guest = guestOf(user)
  return {
    name: user.name || guest?.name || user.email,
    status: guest?.status?.toUpperCase() ?? '',
    isOrganizer: same(calendar.organizer?.email, user.email)
  }
}

export const receiverName = (to: SMTP['to']) => to?.[0]?.name || to?.[0]?.email || ''

// yes: in the plans; ask: no answer yet; no: declined; off: cancelled.
export type EventLook = 'yes' | 'ask' | 'maybe' | 'no' | 'off'

const ANSWERS: Record<string, EventLook> = { ACCEPTED: 'yes', TENTATIVE: 'maybe', DECLINED: 'no' }

export const eventLook = (calendar: SMTPCalendar, receiver: Receiver | null): EventLook => {
  const state = inviteState(calendar)
  if (state === 'cancelled') return 'off'
  // Nobody is asked: the event of the organizer, or one that is only published.
  if (receiver?.isOrganizer || state === 'reply') return 'yes'
  const isAsked = state === 'invite' || !!receiver?.status
  return isAsked ? (ANSWERS[receiver?.status ?? ''] ?? 'ask') : 'yes'
}

// ---- What is said under the drawing ----------------------------------------

const clockLine = (calendar: SMTPCalendar, place: CalendarPlace): string => {
  if (place.allDay) return 'All day: the same dates in every time zone.'
  if (place.clock === 'viewer') {
    const { tz } = calendar
    const zone = tz && tz.toUpperCase() !== 'UTC' ? ` The invite was made for ${tz}.` : ''
    return `Shown on your clock, ${place.zone}.${zone}`
  }
  if (place.clock === 'sender') {
    return `The zone «${place.zone}» is not known here: this is the sender’s clock, not yours.`
  }
  return 'The invite names no time zone: it is this hour on every clock.'
}

const answerLine = (calendar: SMTPCalendar, receiver: Receiver | null, look: EventLook): string => {
  const who = receiver?.name || 'The receiver'
  if (look === 'off') return 'This mail cancels the event: a calendar strikes it through or takes it away.'
  if (inviteState(calendar) === 'reply') {
    const [guest] = calendar.attendees ?? []
    const answer = attendeeStatusLabel(guest?.status)
    const words = guest && answer ? ` from ${guest.name || guest.email}: ${answer}` : ''
    return `This mail is an answer to an invite${words}. The event itself does not change.`
  }
  // Delegated, or a word of the sender's own: neither a yes nor silence.
  if (look === 'ask' && receiver?.status && receiver.status !== 'NEEDS-ACTION') {
    return `The answer of ${who} is «${attendeeStatusLabel(receiver.status)}».`
  }
  if (look === 'ask') return `${who} has not answered yet: calendars draw such an event as an outline.`
  if (look === 'maybe') return `${who} answered «Maybe»: calendars draw such an event hatched or pale.`
  if (look === 'no') return `${who} declined: calendars strike such an event through or hide it.`
  return ''
}

export const calendarCaption = (
  calendar: SMTPCalendar,
  place: CalendarPlace | null,
  receiver: Receiver | null
): string => {
  const look = eventLook(calendar, receiver)
  if (!place) return 'The invite has no date to read: a calendar has no place for it.'
  return [
    answerLine(calendar, receiver, look),
    clockLine(calendar, place),
    !place.allDay && !calendar.end && 'The invite has no end time.',
    calendar.rrule && `Later dates follow the rule ${calendar.rrule}.`,
    'Drawn in general: every calendar looks a little different.'
  ]
    .filter(Boolean)
    .join(' ')
}
