import { describe, expect, it } from 'vitest'
import { genaiCallMock } from '../mocks'
import { callOutcome, costReason, formatClock, formatCost, formatMs, formatTokens } from './format'

describe('formatCost', () => {
  it.each([
    [1.234, '≈$1.23'],
    [0.1204, '≈$0.120'],
    [0.0087, '≈$0.0087'],
    [0.000098, '≈$0.000098'],
    [0, '≈$0']
  ])('%d is %s', (value, text) => expect(formatCost(value)).toBe(text))

  it('an unknown price is a dash, never $0', () => expect(formatCost(null)).toBe('—'))
})

describe('formatTokens', () => {
  it.each([
    [0, '0'],
    [4727, '4,727'],
    [61234, '61.2k'],
    [180400, '180k'],
    [null, '—']
  ])('%s is %s', (value, text) => expect(formatTokens(value)).toBe(text))
})

describe('formatMs', () => {
  it.each([
    [0, '0 ms'],
    [640, '640 ms'],
    [6420, '6.42 s'],
    [18400, '18.4 s'],
    [null, '—']
  ])('%s is %s', (value, text) => expect(formatMs(value)).toBe(text))
})

describe('costReason', () => {
  it('nothing to explain when the cost is known', () => {
    expect(costReason({ ...genaiCallMock, cost_usd: 0.1 })).toBe('')
  })
  it('no token counts', () => {
    expect(costReason({ ...genaiCallMock, cost_usd: null, input_tokens: null })).toMatch(/no token counts/)
  })
  it('a self-hosted model', () => {
    const call = { ...genaiCallMock, cost_usd: null, provider: 'openai-compatible' }
    expect(costReason(call)).toMatch(/self-hosted.*genai\.prices/)
    expect(costReason({ ...call, provider: 'ollama' })).toMatch(/self-hosted/)
  })
  it('a model without a list price', () => {
    expect(costReason({ ...genaiCallMock, cost_usd: null })).toMatch(/not in the price list/)
  })
})

describe('callOutcome', () => {
  it('names the HTTP status of a failed call', () => {
    expect(callOutcome({ ...genaiCallMock, error: 'Overloaded', status_code: 529 })).toEqual({ failed: true, text: 'error 529' })
  })
  it('status 0 with an error is no answer', () => {
    expect(callOutcome({ ...genaiCallMock, error: 'refused', status_code: 0 })).toEqual({ failed: true, text: 'no answer' })
  })
  it('the finish reason otherwise', () => {
    expect(callOutcome({ ...genaiCallMock, finish_reason: 'stop' })).toEqual({ failed: false, text: 'stop' })
  })
})

describe('formatClock', () => {
  const at = (day: number) => new Date(2026, 11, day, 9, 5, 7).toISOString()
  const now = new Date(2026, 11, 23, 12)

  it('the time, and the day when it is not today', () => {
    expect(formatClock(at(23), now)).toEqual({ time: '09:05:07', day: '' })
    expect(formatClock(at(21), now)).toEqual({ time: '09:05:07', day: '21 Dec' })
  })
})
