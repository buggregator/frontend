import { expect, it } from 'vitest'
import { browserClock, browserDateTime, browserUnixClock } from './browser-time'

const at = new Date(2026, 11, 25, 14, 2, 9)

it('writes the time as the browser does', () => {
  expect(browserClock(at)).toBe(at.toLocaleTimeString([], { hour12: false }))
  expect(browserUnixClock(at.getTime() / 1000)).toBe(browserClock(at))
  expect(browserDateTime(at.toISOString())).toBe(at.toLocaleString())
  expect(browserDateTime(at, { dateStyle: 'medium' })).toBe(at.toLocaleString([], { dateStyle: 'medium' }))
})

it('no time, no text', () =>
  expect([browserClock('soon'), browserUnixClock(0), browserDateTime(null)]).toEqual(['', '', '']))
