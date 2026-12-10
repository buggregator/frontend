import { describe, expect, it } from 'vitest'
import { parseTracesQuery, slowerLabel, toTracesQuery } from './traces-filters'

// The Traces page keeps its filters in the URL (#9245).
describe('traces filters in the URL', () => {
  it('defaults: all sources, no search, any duration, every service', () => {
    expect(parseTracesQuery({})).toEqual({ source: '', q: '', slower: 0, service: '' })
  })

  it('reads source, search, «slower than» and service', () => {
    expect(parseTracesQuery({ source: 'otel', q: ' /orders ', slower: '500', service: 'mailer' })).toEqual({
      source: 'otel',
      q: '/orders',
      slower: 500,
      service: 'mailer'
    })
  })

  it('ignores an unknown source and a bad duration', () => {
    expect(parseTracesQuery({ source: 'zipkin', slower: 'fast' })).toMatchObject({ source: '', slower: 0 })
  })

  it('leaves defaults out of the URL', () => {
    expect(toTracesQuery({ source: '', q: '', slower: 0, service: '' })).toEqual({})
    expect(toTracesQuery({ source: 'sentry', q: 'cart', slower: 1000, service: 'api' })).toEqual({
      source: 'sentry',
      q: 'cart',
      slower: '1000',
      service: 'api'
    })
  })

  it('names a threshold', () => {
    expect(slowerLabel(500)).toBe('500 ms')
    expect(slowerLabel(2000)).toBe('2 s')
  })
})
