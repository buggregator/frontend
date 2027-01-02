import { describe, expect, it } from 'vitest'
import {
  costDuration, durationText, exactDuration, fineDuration, functionDuration, measuredDuration, secondsDuration,
  setDuration, shortNumber, spanDuration
} from './duration-kinds'

// The same durations in every kind: what differs is seen at a glance.
describe('kinds of a duration', () => {
  it.each([
    // ms, most pages, models, service map, spans, Inspector, profiles, Ray
    [0.07, '0 ms', '0 ms', '0 ms', '0.1 ms', '0.07 ms', '0.07 ms', '0.07 ms'],
    [8.34, '8 ms', '8 ms', '8 ms', '8.3 ms', '8.34 ms', '8.3 ms', '8 ms'],
    [380, '380 ms', '380 ms', '380 ms', '380 ms', '380 ms', '380 ms', '380 ms'],
    [1234, '1.2 s', '1.23 s', '1.2 s', '1.2 s', '1.23 s', '1.23 s', '1.234 s'],
    [12_340, '12 s', '12.3 s', '12 s', '12 s', '12.34 s', '12.34 s', '12.34 s'],
    [75_000, '1 min 15 s', '1 min 15 s', '75 s', '1 min 15 s', '75.00 s', '75.00 s', '1 min 15 s']
  ])('%s ms', (ms, ...texts) => {
    const kinds = [durationText, fineDuration, secondsDuration, spanDuration, exactDuration, costDuration, measuredDuration]
    expect(kinds.map((kind) => kind(ms))).toEqual(texts)
  })

  it.each([[0, '0 ms'], [0.0000125, '12.5 µs'], [0.0031, '3.1 ms'], [1.234, '1.23 s'], [12.34, '12.3 s']])(
    'a function of PHP, %s s', (seconds, text) => expect(functionDuration(seconds)).toBe(text)
  )

  it('a time that was set is not rounded', () =>
    expect([300, 1000, 1250].map(setDuration)).toEqual(['300 ms', '1 s', '1.25 s']))

  it('a short number keeps one digit that says something', () =>
    expect([0, 0.034, 2, 242.64, -1.26].map(shortNumber)).toEqual(['0', '0.03', '2', '242.6', '1.3']))
})
