import { describe, expect, it } from 'vitest'
import { RouteName } from '@/shared/types'
import {
  observabilityTabOf,
  observabilityTabs,
  observabilityTotal,
  sharedQuery
} from './observability-tabs'

describe('sharedQuery', () => {
  it('carries search and service to Traces and Logs', () => {
    const query = { q: '/checkout', service: 'checkout-api', slower: '500', errors: '1' }
    expect(sharedQuery(query, 'logs')).toEqual({ q: '/checkout', service: 'checkout-api' })
    expect(sharedQuery(query, 'traces')).toEqual({ q: '/checkout', service: 'checkout-api' })
  })

  it('keeps one trace source; Monolog or several sources do not reach Traces', () => {
    expect(sharedQuery({ source: 'otel' }, 'traces')).toEqual({ source: 'otel' })
    expect(sharedQuery({ source: 'monolog' }, 'traces')).toEqual({})
    expect(sharedQuery({ source: ['sentry', 'otel'] }, 'traces')).toEqual({})
  })

  it('Logs take every source they know', () => {
    expect(sharedQuery({ source: 'Sentry' }, 'logs')).toEqual({ source: ['sentry'] })
    expect(sharedQuery({ source: ['monolog', 'otel', 'x'] }, 'logs')).toEqual({ source: ['monolog', 'otel'] })
  })

  it('Errors get only the screen mark: its filters are its own', () => {
    expect(sharedQuery({ q: 'x', service: 'y' }, 'errors')).toEqual({ obs: '1' })
  })
})

describe('observabilityTabs', () => {
  it('three tabs with counts; nothing arrived is no number', () => {
    const tabs = observabilityTabs({ errors: 3, traces: 16, logs: 0 }, {})
    expect(tabs.map((t) => [t.id, t.count])).toEqual([
      ['errors', 3],
      ['traces', 16],
      ['logs', null]
    ])
    expect(tabs[0].to).toEqual({ name: RouteName.SentryExceptions, query: { obs: '1' } })
  })

  it('no counts yet: no numbers', () => {
    expect(observabilityTabs(null, {}).every((t) => t.count === null)).toBe(true)
  })
})

describe('observabilityTabOf', () => {
  it('Traces, the trace page and Logs are tabs of the screen', () => {
    expect(observabilityTabOf(RouteName.Traces, {})).toBe('traces')
    expect(observabilityTabOf(RouteName.SentryTraceDetail, {})).toBe('traces')
    expect(observabilityTabOf(RouteName.Logs, {})).toBe('logs')
  })

  it('the exceptions list only when opened as the tab', () => {
    expect(observabilityTabOf(RouteName.SentryExceptions, { obs: '1' })).toBe('errors')
    expect(observabilityTabOf(RouteName.SentryExceptions, {})).toBeNull()
    expect(observabilityTabOf(RouteName.SentryMetrics, { obs: '1' })).toBeNull()
  })
})

describe('observabilityTotal', () => {
  it('sums the three kinds; unknown stays unknown', () => {
    expect(observabilityTotal({ errors: 3, traces: 16, logs: 25 })).toBe(44)
    expect(observabilityTotal(null)).toBeNull()
  })
})
