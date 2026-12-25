import { describe, expect, it } from 'vitest'
import { detail, item, ITEMS, span } from './request-mocks'
import { requestSections, spansOf } from './request-parts'

const said = (known: Parameters<typeof requestSections>[0]) =>
  requestSections(known).map(({ id, count, failed }) => [id, count, !!failed])

describe('requestSections', () => {
  it('only what the request has, in one order, with counts and failures', () => {
    const spans = [span('INSERT', 'db', 20, 5), span('POST pay', 'http.client', 60, 4000, { is_error: true })]
    expect(said({ items: ITEMS, detail: detail(spans) })).toEqual([
      ['overview', undefined, false],
      ['error', 1, true],
      ['trace', 3, true],
      ['logs', 1, false],
      ['queries', 1, false],
      ['calls', 1, true],
      ['mail', 1, false]
    ])
  })

  it('without a stored trace: the sections of its events', () => {
    expect(said({ items: ITEMS.slice(3) }).map(([id]) => id)).toEqual(['overview', 'error', 'mail'])
  })

  it('counts what the server left out, and says when it did not read all', () => {
    expect(said({ items: ITEMS, counts: { mail: 14 } }).at(-1)).toEqual(['mail', 14, false])
    expect(said({ items: ITEMS, counts: { log: 200 }, truncated: true }).find(([id]) => id === 'logs')?.[1]).toBe('200+')
  })

  it('dumps of any kind are one section; a type nobody knows has its own, the last', () => {
    const items = [
      item('a', 0, { kind: 'new-kind', type: 'new-kind' }),
      item('b', 1, { kind: 'dump', type: 'var-dump' }),
      item('c', 2, { kind: 'ray', type: 'ray' })
    ]
    expect(said({ items })).toEqual([['overview', undefined, false], ['dumps', 2, false], ['new-kind', 1, false]])
  })
})

describe('spansOf', () => {
  const sent = span('publish', 'queue.publish', 10, 1)
  it('a job is its run, when a worker told of it', () => {
    const run = span('RefundPayment', 'queue.process', 900, 60, { is_transaction: true, is_error: true })
    expect(spansOf(detail([sent, run])).jobs).toEqual([run])
  })
  it('else that it was sent', () => {
    expect(spansOf(detail([sent])).jobs).toEqual([sent])
  })
})
