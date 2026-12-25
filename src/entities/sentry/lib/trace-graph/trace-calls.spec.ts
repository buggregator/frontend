import { describe, expect, it } from 'vitest'
import type { SentrySpan } from '../../types'
import { buildTraceCalls } from './trace-calls'
import { timeByService } from './trace-graph'

const span = (
  id: string,
  parent: string | null,
  service: string,
  start: number,
  duration: number,
  extra: Partial<SentrySpan> = {}
): SentrySpan => ({
  span_id: id,
  parent_span_id: parent,
  op: 'http.server',
  description: id,
  status: 'ok',
  start_offset_ms: start,
  duration_ms: duration,
  peer_type: null,
  peer_address: null,
  is_error: false,
  service_name: service,
  ...extra
})

// shop → checkout → payments → payments.example, which sends no spans.
const spans: SentrySpan[] = [
  span('root', null, 'shop', 0, 372),
  span('sel', 'root', 'shop', 10, 14, { op: 'db.query' }),
  span('cli', 'root', 'shop', 30, 320, { op: 'http.client', is_error: true, peer_address: 'checkout:8080' }),
  span('orders', 'cli', 'checkout', 33, 317),
  span('pay', 'orders', 'checkout', 50, 300, { op: 'http.client' }),
  span('charge', 'pay', 'payments', 50, 900),
  span('ext', 'charge', 'payments', 60, 880, { op: 'http.client', peer_address: 'https://payments.example/charge' })
]

describe('buildTraceCalls (#12557)', () => {
  const { nodes, edges } = buildTraceCalls(spans)
  const node = (label: string) => nodes.find((n) => n.label === label)!

  it('a box per service, and one for a host nothing came from', () => {
    expect(nodes.map((n) => [n.label, n.external])).toEqual([
      ['shop', false],
      ['checkout', false],
      ['payments', false],
      ['payments.example', true]
    ])
  })

  it('a box says how long it worked, its queries and whether something failed', () => {
    expect(node('shop')).toMatchObject({ ms: 372, calls: 1, queries: 1, failed: true, spanId: 'root' })
    expect(node('checkout')).toMatchObject({ ms: 317, queries: 0, failed: false })
  })

  it('the calls go left to right, one that failed is red', () => {
    expect(edges.map((e) => [e.source, e.target, e.ms, e.isErr])).toEqual([
      ['shop', 'checkout', 320, true],
      ['checkout', 'payments', 300, false],
      ['payments', 'host:payments.example', 880, false]
    ])
    expect(node('checkout').x).toBeGreaterThan(node('shop').x)
  })

  it('the longest work inside a call to a host marks the host', () => {
    expect(nodes.filter((n) => n.longest).map((n) => n.label)).toEqual(['payments.example'])
  })

  it('names a host though its call has spans under it: of its own service, of a call to another host', () => {
    const http = (id: string, parent: string, host: string) => span(id, parent, 'a', 0, 10, { op: 'http.client', peer_address: host })
    const hosts = (all: SentrySpan[]) =>
      buildTraceCalls([span('root', null, 'a', 0, 100), ...all]).nodes.filter((n) => n.external).map((n) => [n.label, n.calls])
    expect(hosts([http('c', 'root', 'x.example'), span('dns', 'c', 'a', 1, 2, { op: 'dns' })])).toEqual([['x.example', 1]])
    expect(hosts([http('c', 'root', 'x.example'), http('d', 'c', 'y.example')])).toEqual([['x.example', 1], ['y.example', 1]])
    // Two libraries tell of one call.
    expect(hosts([http('c', 'root', 'x.example'), http('d', 'c', 'x.example')])).toEqual([['x.example', 1]])
    // The host answered itself: it has a box of its own.
    expect(hosts([http('c', 'root', 'b:80'), span('mid', 'c', 'a', 1, 8, { op: 'middleware' }), span('b', 'mid', 'b', 2, 5)])).toEqual([])
  })

  it('calls of one service to another are one line with their count', () => {
    const twice = buildTraceCalls([
      span('root', null, 'a', 0, 100),
      span('b1', 'root', 'b', 0, 10),
      span('b2', 'root', 'b', 20, 10)
    ])
    expect(twice.edges).toHaveLength(1)
    // No span of the call itself on the side of «a»: the time is that of «b».
    expect(twice.edges[0]).toMatchObject({ count: 2, ms: 20 })
    expect(twice.nodes[1]).toMatchObject({ calls: 2, ms: 20 })
  })

  it('a service called back by its callee does not work longer than the trace', () => {
    const { nodes: boxes } = buildTraceCalls([
      span('root', null, 'shop', 0, 412),
      span('a', 'root', 'billing', 10, 380),
      span('b', 'a', 'shop', 20, 340)
    ])
    expect(boxes.map((n) => [n.label, n.ms])).toEqual([['shop', 412], ['billing', 380]])
  })

  it('one failed call of many makes the line red', () => {
    const calls = Array.from({ length: 25 }, (_, i) => span(`c${i}`, 'root', 'prices', i * 20, 15, { is_error: i === 3 }))
    const [line] = buildTraceCalls([span('root', null, 'shop', 0, 520), ...calls]).edges
    expect(line).toMatchObject({ isErr: true, errors: 1, count: 25, ms: 375 })
  })

  it('the marked service is the first of «By service»', () => {
    const prices = Array.from({ length: 5 }, (_, i) => span(`p${i}`, 'root', 'prices', 100 + i * 60, 55))
    const all = [span('root', null, 'shop', 0, 400), span('one', 'root', 'search', 0, 100), ...prices]
    expect(timeByService(all)[0].name).toBe('prices')
    expect(buildTraceCalls(all).nodes.filter((n) => n.longest).map((n) => n.id)).toEqual(['prices'])
  })

  it('no spans, a parent cycle, one service: nothing breaks', () => {
    expect(buildTraceCalls([]).nodes).toEqual([])
    expect(buildTraceCalls([span('a', 'b', 'x', 0, 1), span('b', 'a', 'x', 0, 1)]).nodes).toHaveLength(1)
  })
})
