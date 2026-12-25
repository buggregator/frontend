import { describe, expect, it } from 'vitest'
import { around, markersOf, momentsOf } from './moments'
import { detail, ITEMS, span } from './request-mocks'

describe('momentsOf', () => {
  it('spans and events on one scale, each with the section it opens', () => {
    const trace = detail([span('INSERT', 'db', 20, 5)])
    const moments = momentsOf(ITEMS, trace, markersOf(ITEMS, trace))
    expect(moments.map(({ title, at, section, event }) => [title, at, event?.type ?? section])).toEqual([
      ['POST /checkout', 0, 'trace'],
      ['Checkout started', 10, 'logs'],
      ['INSERT', 20, 'queries'],
      ['PaymentTimeout', 4900, 'sentry'],
      ['Payment failed', 4950, 'smtp']
    ])
  })

  it('without a trace the first event is the start', () => {
    expect(momentsOf(ITEMS.slice(3), null, []).map(({ id, at }) => [id, at])).toEqual([['err', 0], ['mail', 50]])
  })
})

describe('around', () => {
  const list = momentsOf(ITEMS, null, [])
  it('the nearest before and after, and how many more there are', () => {
    const near = around(list, 'err', { before: 1, after: 6 })
    expect([near.before.map((m) => m.id), near.now?.id, near.after.map((m) => m.id)]).toEqual([['call'], 'err', ['mail']])
    expect([near.earlier, near.later]).toEqual([2, 0])
  })
  it('nothing for an event that is not among them', () => {
    expect(around(list, 'other').now).toBeUndefined()
  })
})
