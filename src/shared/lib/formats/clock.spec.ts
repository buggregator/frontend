import { describe, expect, it } from 'vitest'
import { clock, clockOrDay, unixClock } from './clock'

const at = new Date(2026, 11, 25, 4, 2, 9, 48)

describe('clock', () => {
  it('minutes, seconds, milliseconds', () => {
    expect([clock(at, 'min'), clock(at), clock(at, 'ms')]).toEqual(['04:02', '04:02:09', '04:02:09.048'])
  })

  it('no time, no text', () => {
    expect(['', 'soon', null, undefined].map((v) => clock(v))).toEqual(['', '', '', ''])
    expect(clockOrDay('soon')).toBe('')
  })

  it('from the seconds of an event; 0 is no time', () => {
    expect(unixClock(at.getTime() / 1000, 'ms')).toBe('04:02:09.048')
    expect([unixClock(0), unixClock(undefined)]).toEqual(['', ''])
  })

  it('the day stands before the clock of another date', () => {
    expect(clockOrDay(at, new Date(2026, 11, 25, 23, 59))).toBe('04:02:09')
    expect(clockOrDay(at, new Date(2026, 11, 26, 0, 1))).toBe('25 Dec 04:02:09')
    expect(clockOrDay(at, new Date(2026, 11, 26, 0, 1), 'DD.MM')).toBe('25.12 04:02:09')
  })
})
