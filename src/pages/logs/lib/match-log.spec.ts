import { describe, expect, it } from 'vitest'
import { parseLogsQuery } from './logs-filters'
import { matchesLog } from './match-log'
import { logLine } from './test-utils'

const monolog = logLine('1', {
  body: 'Charging card for order draft #A-1043',
  channel: 'payments',
  level: 'error',
  trace_id: 'aca37'
})
const otel = logLine('2', {
  source: 'otel',
  body: 'Slow query on orders',
  level: 'warn',
  service_name: 'checkout-api'
})

const f = (query: Record<string, string | string[]>) => parseLogsQuery(query)

describe('matchesLog', () => {
  it('needs every search word in the message, any case', () => {
    expect(matchesLog(monolog, f({ q: 'ORDER card' }))).toBe(true)
    expect(matchesLog(monolog, f({ q: 'order refund' }))).toBe(false)
    // The channel is not the message.
    expect(matchesLog(monolog, f({ q: 'payments' }))).toBe(false)
  })

  it('applies the source, level, channel, service and trace picks', () => {
    expect(matchesLog(monolog, f({ level: ['error', 'warning'] }))).toBe(true)
    expect(matchesLog(monolog, f({ level: 'info' }))).toBe(false)
    expect(matchesLog(monolog, f({ channel: 'app' }))).toBe(false)
    expect(matchesLog(monolog, f({ trace: 'aca37' }))).toBe(true)
    expect(matchesLog(monolog, f({ trace: 'other' }))).toBe(false)
    expect(matchesLog(otel, f({ source: 'otel', service: 'checkout-api' }))).toBe(true)
    expect(matchesLog(otel, f({ source: 'monolog' }))).toBe(false)
    expect(matchesLog(otel, f({ service: 'gateway' }))).toBe(false)
    expect(matchesLog(otel, f({ level: 'warning' }))).toBe(true)
  })
})
