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
  // The server's rule since server#544 (logs_stream.go): every word, or
  // "quoted phrase", in the message or in a value of the attributes. A live
  // line must match the same, or it shows only after a reload (#9332).
  it('needs every search word in the message, in any order and any case', () => {
    expect(matchesLog(monolog, f({ q: 'CARD for order' }))).toBe(true)
    expect(matchesLog(monolog, f({ q: 'order card' }))).toBe(true)
    expect(matchesLog(monolog, f({ q: 'order refund' }))).toBe(false)
    // The channel is not the message.
    expect(matchesLog(monolog, f({ q: 'payments' }))).toBe(false)
  })

  it('keeps a "quoted phrase" whole', () => {
    expect(matchesLog(monolog, f({ q: '"charging card" A-1043' }))).toBe(true)
    expect(matchesLog(monolog, f({ q: '"card charging"' }))).toBe(false)
    // An unclosed quote runs to the end.
    expect(matchesLog(monolog, f({ q: 'order "card for' }))).toBe(true)
  })

  it('finds «card declined» in a live line «Declined: card 4242»', () => {
    const line = logLine('3', { body: 'Declined: card 4242' })
    expect(matchesLog(line, f({ q: 'card declined' }))).toBe(true)
  })

  it('finds a word only in Monolog context or extra', () => {
    const line = logLine('4', {
      body: 'Payment failed',
      attributes: { context: { reason: 'Card DECLINED', order: { id: 1043 } }, extra: { host: 'web-1' } }
    })
    expect(matchesLog(line, f({ q: 'payment declined' }))).toBe(true)
    expect(matchesLog(line, f({ q: 'failed 1043' }))).toBe(true)
    expect(matchesLog(line, f({ q: 'web-1' }))).toBe(true)
    // Keys are not searched.
    expect(matchesLog(line, f({ q: 'reason' }))).toBe(false)
  })

  it('finds a word in a Sentry attribute value, not in its type', () => {
    const line = logLine('5', {
      source: 'sentry',
      body: 'Checkout failed',
      attributes: { 'payment.gateway': { value: 'stripe', type: 'string' }, retries: { value: 3, type: 'integer' } }
    })
    expect(matchesLog(line, f({ q: 'checkout stripe' }))).toBe(true)
    expect(matchesLog(line, f({ q: 'checkout 3' }))).toBe(true)
    expect(matchesLog(line, f({ q: 'checkout string' }))).toBe(false)
    expect(matchesLog(line, f({ q: 'integer' }))).toBe(false)
  })

  it('searches OTel attributes and array items; booleans and null are not text', () => {
    const line = logLine('6', {
      source: 'otel',
      body: 'Request done',
      attributes: { 'http.route': '/orders/{id}', tags: ['beta', 'eu'], cached: true, user: null }
    })
    expect(matchesLog(line, f({ q: 'orders' }))).toBe(true)
    expect(matchesLog(line, f({ q: 'request eu' }))).toBe(true)
    expect(matchesLog(line, f({ q: 'true' }))).toBe(false)
    expect(matchesLog(line, f({ q: 'null' }))).toBe(false)
  })

  // SQLite lower() folds ASCII only: a live line must not match more.
  it('folds case for Latin letters only, as the server', () => {
    const line = logLine('7', { body: 'Ошибка оплаты' })
    expect(matchesLog(line, f({ q: 'Ошибка' }))).toBe(true)
    expect(matchesLog(line, f({ q: 'ошибка' }))).toBe(false)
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
