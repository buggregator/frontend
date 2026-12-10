import { describe, expect, it } from 'vitest'
import {
  attributeEntries,
  fromMonologEvent,
  logKey,
  logLineText,
  normalizeLogLine,
  toLogLevel
} from './log-line'
import { logLine, monologEvent } from './test-utils'

describe('toLogLevel', () => {
  it('keeps the shared levels and maps Monolog names as the server does', () => {
    expect(['trace', 'debug', 'info', 'warn', 'error', 'fatal'].map(toLogLevel)).toEqual([
      'trace',
      'debug',
      'info',
      'warn',
      'error',
      'fatal'
    ])
    expect(['WARNING', 'notice', 'critical', 'alert', 'Emergency'].map(toLogLevel)).toEqual([
      'warn',
      'info',
      'fatal',
      'fatal',
      'fatal'
    ])
    expect(toLogLevel('odd')).toBeNull()
  })
})

describe('fromMonologEvent', () => {
  it('turns a live Monolog record into a line as /api/logs lists it', () => {
    const line = fromMonologEvent(
      monologEvent(
        'u1',
        {
          message: 'Card declined',
          level: 300,
          level_name: 'WARNING',
          channel: 'payments',
          context: { cart_id: 1 },
          extra: { trace_id: 'tr1' }
        },
        { timestamp: 1795338814.5 }
      )
    )
    expect(line).toEqual({
      source: 'monolog',
      id: 'u1',
      level: 'warn',
      level_name: 'WARNING',
      body: 'Card declined',
      channel: 'payments',
      service_name: '',
      trace_id: 'tr1',
      span_id: '',
      timestamp: new Date(1795338814500).toISOString(),
      project: 'default',
      attributes: { context: { cart_id: 1 }, extra: { trace_id: 'tr1' } }
    })
    // The same key as the server's row of this record: dedupe works.
    expect(logKey(line)).toBe(logKey(logLine('u1')))
    expect(fromMonologEvent(monologEvent('c', { level: 500 })).level).toBe('fatal')
  })
})

describe('normalizeLogLine', () => {
  it('fills what is missing and keeps the level in the vocabulary', () => {
    const line = normalizeLogLine({
      source: 'otel',
      id: 'o1',
      level: 'WARN',
      body: 'slow',
      attributes: null
    })
    expect(line).toMatchObject({
      source: 'otel',
      id: 'o1',
      level: 'warn',
      channel: '',
      trace_id: ''
    })
    expect(normalizeLogLine({ source: 'sentry', id: 's', level: 'weird' }).level).toBe('info')
  })
})

describe('attributes and copy', () => {
  it('lists Sentry attributes by key, typed values as their value', () => {
    expect(
      attributeEntries({
        'sentry.sdk.name': { value: 'sentry.php', type: 'string' },
        'http.status': 500,
        tags: { a: 1 }
      })
    ).toEqual([
      ['http.status', '500'],
      ['sentry.sdk.name', 'sentry.php'],
      ['tags', '{"a":1}']
    ])
    expect(attributeEntries(null)).toEqual([])
  })

  it('writes a line as text', () => {
    expect(
      logLineText(
        logLine('m', {
          body: 'Cart started',
          attributes: { context: { cart_id: 1 }, extra: [] }
        })
      )
    ).toBe('[2026-11-22T13:00:00.000Z] app.INFO: Cart started {"cart_id":1}')
    expect(
      logLineText(
        logLine('s', {
          source: 'sentry',
          body: 'Boom',
          level: 'error',
          level_name: 'error',
          attributes: { a: 1 }
        })
      )
    ).toBe('[2026-11-22T13:00:00.000Z] checkout-api.ERROR: Boom {"a":1}')
  })
})
