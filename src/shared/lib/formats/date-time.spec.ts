import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { daysBetween, formatDate, fromNow, toDate } from './date-time'

const AT = new Date(2026, 0, 5, 7, 8, 9, 42)

describe('formatDate', () => {
  it.each([
    [undefined, '05.01.2026 07:08:09'],
    ['HH:mm:ss.SSS', '07:08:09.042'],
    ['DD.MM HH:mm:ss', '05.01 07:08:09'],
    ['D MMM', '5 Jan'],
    ['dddd D MMMM', 'Monday 5 January'],
    ['ddd, D MMM', 'Mon, 5 Jan']
  ])('%s → %s', (pattern, text) => {
    expect(formatDate(AT, pattern)).toBe(text)
  })

  it('reads an RFC 3339 string and a day without a clock', () => {
    expect(formatDate(AT.toISOString())).toBe('05.01.2026 07:08:09')
    expect(formatDate('2026-01-05')).toBe('05.01.2026 00:00:00')
  })

  it('says when there is no date', () => {
    expect(formatDate('soon')).toBe('Invalid date')
    expect(formatDate(null)).toBe('Invalid date')
    expect(fromNow(undefined)).toBe('Invalid date')
  })
})

describe('fromNow', () => {
  const NOW = new Date(2026, 2, 31, 12)
  const S = 1000
  const M = 60 * S
  const H = 60 * M

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })
  afterEach(() => vi.useRealTimers())

  it.each([
    [0, 'a few seconds ago'],
    [44 * S, 'a few seconds ago'],
    [45 * S, 'a minute ago'],
    [89 * S, 'a minute ago'],
    [90 * S, '2 minutes ago'],
    [44 * M, '44 minutes ago'],
    [45 * M, 'an hour ago'],
    [90 * M, '2 hours ago'],
    [21 * H, '21 hours ago'],
    [22 * H, 'a day ago'],
    [36 * H, '2 days ago'],
    [-3 * H, 'in 3 hours'],
    [-10 * S, 'in a few seconds']
  ])('%s ms back: %s', (ms, text) => {
    expect(fromNow(NOW.getTime() - ms)).toBe(text)
  })

  it.each([
    [new Date(2026, 2, 6, 12), '25 days ago'],
    [new Date(2026, 2, 5, 12), 'a month ago'],
    [new Date(2026, 1, 28, 12), 'a month ago'],
    [new Date(2025, 11, 31, 12), '3 months ago'],
    [new Date(2025, 4, 31, 12), '10 months ago'],
    [new Date(2025, 3, 30, 12), 'a year ago'],
    [new Date(2023, 2, 31, 12), '3 years ago']
  ])('%s: %s', (date, text) => {
    expect(fromNow(date)).toBe(text)
  })
})

it('daysBetween counts midnights, not hours', () => {
  expect(daysBetween(new Date(2026, 0, 4, 23, 59), new Date(2026, 0, 5, 0, 1))).toBe(1)
  expect(daysBetween(AT, new Date(2026, 0, 5, 23))).toBe(0)
  // over the change to summer time
  expect(daysBetween(new Date(2026, 2, 28), new Date(2026, 2, 30))).toBe(2)
})

it('toDate takes a number as milliseconds', () => {
  expect(toDate(AT.getTime())).toEqual(AT)
})

describe('the second of two equal hours in autumn', () => {
  const zone = process.env.TZ

  beforeEach(() => {
    process.env.TZ = 'Europe/Berlin'
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-10-25T01:30:00Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
    if (zone === undefined) delete process.env.TZ
    else process.env.TZ = zone
  })

  it('an event of ten minutes ago is not an hour old', () => {
    expect(fromNow('2026-10-25T01:20:00Z')).toBe('10 minutes ago')
  })
})
