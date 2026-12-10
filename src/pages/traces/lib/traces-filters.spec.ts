import { describe, expect, it } from 'vitest'
import { parseTracesQuery, slowerLabel, toTracesQuery } from './traces-filters'

// The Traces page keeps its filters in the URL (#9245).
describe('traces filters in the URL', () => {
  it('defaults: all sources, no search, any duration, every service', () => {
    expect(parseTracesQuery({})).toEqual({
      source: '',
      q: '',
      slower: 0,
      service: '',
      errors: false,
      sort: 'recent'
    })
  })

  it('reads source, search, «slower than» and service', () => {
    expect(parseTracesQuery({ source: 'otel', q: ' /orders ', slower: '500', service: 'mailer' })).toEqual({
      source: 'otel',
      q: '/orders',
      slower: 500,
      service: 'mailer',
      errors: false,
      sort: 'recent'
    })
  })

  // #9237: only traces with errors, longest first.
  it('reads «with errors» and the order; anything else is the default', () => {
    expect(parseTracesQuery({ errors: '1', sort: 'duration' })).toMatchObject({ errors: true, sort: 'duration' })
    expect(parseTracesQuery({ errors: 'yes', sort: 'size' })).toMatchObject({ errors: false, sort: 'recent' })
  })

  it('ignores an unknown source and a bad duration', () => {
    expect(parseTracesQuery({ source: 'zipkin', slower: 'fast' })).toMatchObject({ source: '', slower: 0 })
  })

  it('leaves defaults out of the URL', () => {
    const none = { source: '', q: '', slower: 0, service: '', errors: false, sort: 'recent' } as const
    expect(toTracesQuery(none)).toEqual({})
    expect(
      toTracesQuery({ source: 'sentry', q: 'cart', slower: 1000, service: 'api', errors: true, sort: 'duration' })
    ).toEqual({
      source: 'sentry',
      q: 'cart',
      slower: '1000',
      service: 'api',
      errors: '1',
      sort: 'duration'
    })
  })

  it('names a threshold', () => {
    expect(slowerLabel(500)).toBe('500 ms')
    expect(slowerLabel(2000)).toBe('2 s')
  })
})
