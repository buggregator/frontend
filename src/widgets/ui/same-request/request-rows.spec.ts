import { describe, expect, it } from 'vitest'
import type { RelatedItem } from '@/shared/lib/request-context'
import { nearbyRows, tiedRows } from './request-rows'

const item = (kind: string, id: string, over: Partial<RelatedItem> = {}): RelatedItem => ({
  time: '', offset_ms: 0, kind, id, title: `${kind} ${id}`, trace_id: 't1', matched_by: 'trace', ...over
})

describe('tiedRows', () => {
  it('errors, the trace, the logs in one line, then the rest; each leads to its page', () => {
    const rows = tiedRows([
      item('mail', 'm', { type: 'smtp' }),
      item('transaction', 'x', { title: 'POST /checkout' }),
      item('span', 's', { is_error: true }),
      item('log', 'l1'),
      item('log', 'l2', { type: 'monolog', is_error: true }),
      item('dump', 'd', { type: 'var-dump', title: '' }),
      item('exception', 'e', { type: 'sentry', is_error: true })
    ])
    const trace = { name: 'sentry-trace-detail', params: { traceId: 't1' } }
    const logs = { name: 'logs', query: { trace: 't1', window: 'all' } }
    expect(rows.map(({ type, title, note, failed, to }) => [type, title, note, !!failed, to])).toEqual([
      ['sentry', 'exception e', undefined, false, '/sentry/e'],
      ['sentry-trace', 'POST /checkout', '1 failed', true, trace],
      ['monolog', '2 logs', '1 error', true, logs],
      ['smtp', 'mail m', undefined, false, '/smtp/m'],
      ['var-dump', 'Var dump', undefined, false, '/var-dump/d']
    ])
  })

  it('one log is its own line; from a log the others are counted without it', () => {
    expect(tiedRows([item('log', 'l', { type: 'monolog', title: 'Paid' })])[0]).toMatchObject({
      title: 'Paid', to: '/monolog/l'
    })
    const [row] = tiedRows([item('log', 'a'), item('log', 'b')], {
      anchor: item('log', 'me'), counts: { log: 3 }
    })
    expect(row.title).toBe('2 other logs')
  })

  it('the count is the server\'s when it left some out; «+» only for logs it did not read to the end', () => {
    const two = [item('log', 'a'), item('log', 'b')]
    expect(tiedRows(two, { counts: { log: 120 }, truncated: true })[0].title).toBe('120 logs')
    expect(tiedRows(two, { counts: { log: 200 }, truncated: true })[0].title).toBe('200+ logs')
  })

  it('an error that is no longer in the feed leads to its trace', () => {
    expect(tiedRows([item('exception', 'e')])[0].to).toEqual({
      name: 'sentry-trace-detail', params: { traceId: 't1' }
    })
  })
})

describe('nearbyRows', () => {
  it('events before requests and logs, the nearest first, with the distance', () => {
    const rows = nearbyRows([
      item('log', 'l', { offset_ms: 1, trace_id: undefined, title: 'Cache was cold' }),
      item('transaction', 'x', { offset_ms: 0 }),
      item('mail', 'far', { type: 'smtp', offset_ms: 2400 }),
      item('dump', 'near', { type: 'var-dump', offset_ms: -340 })
    ])
    expect(rows.map((r) => [r.key, r.note])).toEqual([
      ['dump:near', '340 ms before'],
      ['mail:far', '2.4 s after'],
      ['transaction:x', 'same moment'],
      ['log:l', '1 ms after']
    ])
    expect(rows[3].to).toEqual({ name: 'logs', query: { q: 'Cache was cold', window: 'all' } })
  })

  it('a type this app has no page for is a line without a link', () => {
    expect(nearbyRows([item('new-kind', 'n', { type: 'new-kind', trace_id: undefined })])[0].to).toBeUndefined()
  })
})
