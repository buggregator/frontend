import { describe, expect, it } from 'vitest'
import {
  hasNarrowing,
  isLevelOn,
  parseLogsQuery,
  searchWords,
  toLogsQuery,
  toggleLevel,
  windowSeconds,
  type LogsFilters
} from './logs-filters'

const none: LogsFilters = {
  q: '',
  sources: [],
  levels: [],
  channel: '',
  service: '',
  window: '1h',
  trace: ''
}

describe('logs filters ↔ URL query', () => {
  it('reads the query, repeated keys as lists, the last hour by default', () => {
    expect(
      parseLogsQuery({
        q: ' order  ',
        source: ['sentry', 'OTEL', 'nope'],
        level: ['ERROR', 'warn', 'warn'],
        channel: 'payments',
        service: 'checkout-api',
        trace: 'abc'
      })
    ).toEqual({
      q: 'order',
      sources: ['sentry', 'otel'],
      levels: ['warn', 'error'],
      channel: 'payments',
      service: 'checkout-api',
      window: '1h',
      trace: 'abc'
    })
    expect(parseLogsQuery({})).toEqual(none)
  })

  it('maps the old Monolog level names of older links', () => {
    expect(
      parseLogsQuery({ level: ['warning', 'notice', 'critical', 'alert', 'emergency', 'bogus'] })
        .levels
    ).toEqual(['info', 'warn', 'fatal'])
    expect(toLogsQuery(parseLogsQuery({ level: ['warning', 'error'] })).level).toEqual([
      'warn',
      'error'
    ])
  })

  it('every source or every level picked is no pick', () => {
    const f = parseLogsQuery({
      source: ['monolog', 'sentry', 'otel'],
      level: ['trace', 'debug', 'info', 'warn', 'error', 'fatal']
    })
    expect(f.sources).toEqual([])
    expect(f.levels).toEqual([])
  })

  it('writes only what differs from the defaults', () => {
    expect(toLogsQuery(none)).toEqual({
      q: undefined,
      source: undefined,
      level: undefined,
      channel: undefined,
      service: undefined,
      window: undefined,
      trace: undefined
    })
    const f: LogsFilters = {
      q: 'card',
      sources: ['sentry'],
      levels: ['error'],
      channel: 'app',
      service: '',
      window: '24h',
      trace: 't1'
    }
    expect(toLogsQuery(f)).toEqual({
      q: 'card',
      source: ['sentry'],
      level: ['error'],
      channel: 'app',
      service: undefined,
      window: '24h',
      trace: 't1'
    })
    // A round trip gives the same filters back.
    expect(parseLogsQuery(toLogsQuery(f) as never)).toEqual(f)
  })

  it('level chips: all on without a pick, the rest on after turning one off', () => {
    const all = ['debug', 'info', 'error']
    expect(isLevelOn([], 'debug')).toBe(true)
    expect(toggleLevel([], 'debug', all)).toEqual(['info', 'error'])
    expect(toggleLevel(['info', 'error'], 'debug', all)).toEqual([])
    expect(toggleLevel(['error'], 'info', all)).toEqual(['info', 'error'])
  })

  it('splits the search into distinct words', () => {
    expect(searchWords('  Order  FAILED order ')).toEqual(['order', 'failed'])
    expect(searchWords('')).toEqual([])
  })

  it('reads a window in seconds, all time as none', () => {
    expect(windowSeconds('1h')).toBe(3600)
    expect(windowSeconds('7d')).toBe(604800)
    expect(windowSeconds('all')).toBeNull()
  })

  it('narrowing: a search or a pick, not the window or a trace', () => {
    const base = { ...none, window: '3h', trace: 't' }
    expect(hasNarrowing(base)).toBe(false)
    expect(hasNarrowing({ ...base, service: 'a' })).toBe(true)
    expect(hasNarrowing({ ...base, sources: ['otel'] })).toBe(true)
  })
})
