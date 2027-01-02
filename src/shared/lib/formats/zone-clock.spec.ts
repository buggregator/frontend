import { describe, expect, it } from 'vitest'
import { knownTimeZone, zoneClock } from './zone-clock'

describe('zoneClock', () => {
  const now = Date.parse('2026-11-21T14:12:00Z')

  it('the time alone today, with the date another day', () => {
    expect(zoneClock('2026-11-21T14:10:05.000Z', 'UTC', now)).toBe('14:10')
    expect(zoneClock('2026-11-21T14:10:05.000Z', 'UTC', now, true)).toBe('14:10:05')
    expect(zoneClock('2026-11-20T02:30:00.000Z', 'UTC', now)).toBe('20 Nov 02:30')
  })

  it('in the monitor time zone', () => {
    expect(zoneClock('2026-11-21T02:00:00.000Z', 'Europe/Berlin', now)).toBe('03:00')
  })

  it('an unknown time zone falls back to UTC', () => {
    expect(knownTimeZone('Mars/Base')).toBe('UTC')
    expect(knownTimeZone('')).toBe('UTC')
    expect(zoneClock('2026-11-21T14:10:00.000Z', 'Mars/Base', now)).toBe('14:10')
  })
})
