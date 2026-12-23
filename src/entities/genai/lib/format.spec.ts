import { describe, expect, it } from 'vitest'
import { genaiCallMock } from '../mocks'
import { callOutcome, costReason, formatClock, formatCost, formatMs, formatTokens, formatTokenSums } from './format'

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
    [7_310_000, '7.31M'],
    [null, '—']
  ])('%s is %s', (value, text) => expect(formatTokens(value)).toBe(text))
})

describe('formatTokenSums', () => {
  const sums = { calls: 3, input_tokens: 1200, output_tokens: 30 }
  it('the sums of the calls that report tokens', () => {
    expect(formatTokenSums({ ...sums, untokened_calls: 2 })).toBe('1,200 / 30')
  })
  it('no call reports them: unknown, not 0', () => {
    expect(formatTokenSums({ calls: 3, input_tokens: 0, output_tokens: 0, untokened_calls: 3 })).toBe('—')
  })
})

describe('formatMs', () => {
  it.each([
    [0, '0 ms'],
    [640, '640 ms'],
    [6420, '6.42 s'],
    [18400, '18.4 s'],
    [203_000, '3 min 23 s'],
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
  // The server does not say which: a cut answer or a flex tier of a listed
  // model has no price either.
  it('names every case when tokens are known', () => {
    const reason = costReason({ ...genaiCallMock, cost_usd: null })
    expect(reason).toMatch(/no list price fits/)
    expect(reason).toMatch(/not in the list.*cut.*service tier/)
  })
})

describe('callOutcome', () => {
  const failed = { ...genaiCallMock, answer: '', tool_calls: 0 }
  it('an error after a part of the answer: cut off', () => {
    expect(callOutcome({ ...failed, error: 'closed', status_code: 200, answer: 'Of cour' })).toEqual({ failed: true, text: 'cut off' })
  })
  it('names the HTTP status of a failed call', () => {
    expect(callOutcome({ ...failed, error: 'Overloaded', status_code: 529 })).toEqual({ failed: true, text: 'error 529' })
  })
  it('status 0 with an error is no answer', () => {
    expect(callOutcome({ ...failed, error: 'refused', status_code: 0 })).toEqual({ failed: true, text: 'no answer' })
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
