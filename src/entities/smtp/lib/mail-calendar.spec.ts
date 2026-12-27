import { describe, expect, it } from 'vitest'
import type { SMTPCalendar } from '../types'
import {
  calendarCaption,
  calendarPlace,
  eventLook,
  hoursAround,
  inviteReceiver,
  isOnDay,
  monthOf,
  placeTime,
  weekOf
} from './mail-calendar'

const BERLIN = 'Europe/Berlin'
const iso = (day?: Date) => day?.toISOString().slice(0, 10)
const invite = (over: Partial<SMTPCalendar> = {}): SMTPCalendar => ({
  summary: 'Delivery', method: 'REQUEST', start: '2026-12-28T08:00:00Z', end: '2026-12-28T10:00:00Z', ...over
})
const place = (over: Partial<SMTPCalendar> = {}, zone = BERLIN) => calendarPlace(invite(over), zone)!

describe('the place of an event in a calendar', () => {
  it('a known zone: the hours of the viewer’s clock', () => {
    const p = place()
    expect(iso(p.day)).toBe('2026-12-28')
    expect(p).toMatchObject({ days: 1, from: 9, to: 11, clock: 'viewer', zone: 'CET' })
    expect(placeTime(p)).toBe('09:00 – 11:00')
  })

  it('the viewer’s day may be another one', () => {
    const p = place({ start: '2026-12-31T23:30:00Z', end: '2027-01-01T00:15:00Z' })
    expect(iso(p.day)).toBe('2027-01-01')
    expect(p).toMatchObject({ days: 1, from: 0.5, to: 1.25 })
  })

  it('a zone that is not known: the sender’s clock; no zone at all: any clock', () => {
    const local = { start: '2026-12-28T09:00:00', end: '2026-12-28T11:00:00' }
    expect(place({ ...local, tz: 'W. Europe Standard Time' })).toMatchObject({ from: 9, to: 11, clock: 'sender', zone: 'W. Europe Standard Time' })
    expect(place(local)).toMatchObject({ from: 9, clock: 'any', zone: '' })
  })

  it('whole days: the end is the day after the last', () => {
    expect(place({ all_day: true, start: '2026-12-29', end: '2027-01-01' })).toMatchObject({ days: 3, from: null, allDay: true })
    expect(place({ all_day: true, start: '2026-12-29', end: undefined })).toMatchObject({ days: 1 })
  })

  it('past midnight: a bar over both days; until midnight: one day', () => {
    expect(place({ start: '2026-12-28T21:00:00Z', end: '2026-12-29T01:00:00Z' })).toMatchObject({ days: 2, from: null, allDay: false })
    const late = place({ start: '2026-12-28T21:00:00Z', end: '2026-12-28T23:00:00Z' })
    expect(late).toMatchObject({ days: 1, from: 22, to: 24 })
    expect(placeTime(late)).toBe('22:00 – 00:00')
  })

  it('no end, or one before the start: the start alone', () => {
    expect(placeTime(place({ end: undefined }))).toBe('09:00')
    expect(place({ end: '2026-12-28T07:00:00Z' })).toMatchObject({ days: 1, to: null })
  })

  it.each([[undefined], ['tomorrow'], ['2026-99-99T00:00:00Z']])('no place for the start %s', (start) => {
    expect(calendarPlace(invite({ start }), BERLIN)).toBeNull()
  })
})

describe('weeks, months and hours', () => {
  it('a week goes from Monday to Sunday over the new year', () => {
    const week = weekOf(new Date('2027-01-03T00:00:00Z')).map(iso)
    expect([week[0], week[6]]).toEqual(['2026-12-28', '2027-01-03'])
  })

  it.each([['2026-12-28', 35], ['2026-08-10', 42], ['2027-02-10', 28]])('the month of %s takes %i cells', (day, count) => {
    const cells = monthOf(new Date(`${day}T00:00:00Z`))
    expect(cells).toHaveLength(count)
    expect(cells[0].getUTCDay()).toBe(1)
  })

  it('knows the days it is on', () => {
    const p = place({ all_day: true, start: '2026-12-29', end: '2027-01-01' })
    expect(weekOf(p.day).map((d) => isOnDay(p, d))).toEqual([false, true, true, true, false, false, false])
  })

  it.each([
    [9, 11, 7, { first: 8, count: 7 }],
    [0, 1, 7, { first: 0, count: 7 }],
    [22, 24, 7, { first: 17, count: 7 }],
    [8, 18, 4, { first: 7, count: 12 }],
    [23.5, null, 4, { first: 20, count: 4 }],
    [null, null, 4, { first: 9, count: 4 }]
  ])('from %s to %s in %i rows', (from, to, rows, hours) => {
    expect(hoursAround({ from, to }, rows)).toEqual(hours)
  })
})

describe('the receiver and the look', () => {
  const guests = [
    { name: 'Leo', email: 'leo@x.test', status: 'NEEDS-ACTION' },
    { name: 'Anna', email: 'Anna@x.test', status: 'ACCEPTED' }
  ]
  const look = (over: Partial<SMTPCalendar>, email = 'anna@x.test') => {
    const calendar = invite({ attendees: guests, ...over })
    return eventLook(calendar, inviteReceiver(calendar, [{ email }]))
  }

  it('is the first receiver the invite knows', () => {
    const calendar = invite({ attendees: guests })
    expect(inviteReceiver(calendar, [{ email: 'list@x.test' }, { email: 'anna@x.test' }])).toEqual({ name: 'Anna', status: 'ACCEPTED', isOrganizer: false })
    expect(inviteReceiver(calendar, [{ name: 'List', email: 'list@x.test' }])).toMatchObject({ name: 'List', status: '' })
    expect(inviteReceiver(calendar, [])).toBeNull()
  })

  it.each([['ACCEPTED', 'yes'], ['TENTATIVE', 'maybe'], ['DECLINED', 'no'], ['NEEDS-ACTION', 'ask'], [undefined, 'ask']])(
    'the answer %s looks like %s', (status, expected) => {
      expect(look({ attendees: [{ email: 'anna@x.test', status }] })).toBe(expected)
    })

  it('cancelled wins; a stranger to the invite is asked; nobody is asked by a published event', () => {
    expect(look({ method: 'CANCEL' })).toBe('off')
    expect(look({}, 'list@x.test')).toBe('ask')
    expect(look({ method: 'PUBLISH', attendees: undefined })).toBe('yes')
    expect(look({ method: 'REPLY', organizer: { email: 'anna@x.test' } })).toBe('yes')
  })
})

describe('the words under the calendar', () => {
  const say = (over: Partial<SMTPCalendar> = {}) => {
    const calendar = invite({ attendees: [{ name: 'Anna', email: 'a@x.test', status: 'ACCEPTED' }], ...over })
    return calendarCaption(calendar, calendarPlace(calendar, BERLIN), inviteReceiver(calendar, [{ email: 'a@x.test' }]))
  }

  it('whose clock it is', () => {
    expect(say({ tz: BERLIN })).toContain('Shown on your clock, CET. The invite was made for Europe/Berlin.')
    expect(say({ tz: 'UTC' })).not.toContain('was made for')
    expect(say({ start: '2026-12-28T09:00:00', tz: 'Mars' })).toContain('The zone «Mars» is not known here')
    expect(say({ start: '2026-12-28T09:00:00' })).toContain('names no time zone')
    expect(say({ start: '2026-12-28', all_day: true })).toContain('the same dates in every time zone')
  })

  it('what the mail does, and what is missing', () => {
    expect(say({ status: 'CANCELLED' })).toContain('This mail cancels the event')
    expect(say({ method: 'REPLY' })).toContain('an answer to an invite from Anna: Accepted')
    expect(say({ attendees: [] })).toContain('has not answered yet')
    expect(say({ end: undefined })).toContain('no end time')
    expect(say({ end: '2026-12-28T08:00:00Z' })).not.toContain('no end time')
    const delegated = say({ attendees: [{ name: 'Anna', email: 'a@x.test', status: 'DELEGATED' }] })
    expect(delegated).toContain('The answer of Anna is «Delegated».')
    expect(delegated).not.toContain('has not answered')
    expect(say({ rrule: 'FREQ=WEEKLY' })).toContain('Later dates follow the rule FREQ=WEEKLY.')
    expect(say({ start: undefined })).toBe('The invite has no date to read: a calendar has no place for it.')
  })
})
