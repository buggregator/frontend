import { describe, expect, it } from 'vitest'
import type { SentryServiceMap } from '../../types'
import {
  boundsOf,
  buildServiceMap,
  formatMs,
  formatPercent,
  hotList,
  hotSpots,
  lineWeight,
  litPart,
  periodSeconds,
  serviceCalls
} from './service-map-model'

const edge = (source: string, target: string, count: number, errors = 0, p95: number | null = 100, op = 'http') => ({
  source,
  target,
  op_type: op,
  request_count: count,
  error_count: errors,
  error_rate: count ? errors / count : 0,
  avg_duration_ms: p95,
  p95_duration_ms: p95,
  trace_count: count,
  traces: []
})
const node = (id: string, count: number, errors = 0, kind = 'service') => ({
  id,
  label: id,
  kind,
  request_count: count,
  error_count: errors,
  avg_duration_ms: 50,
  p95_duration_ms: 100
})

// #6540 scenario: 1000 into shop-web over 15 min, 600 / 300 / 100 out.
const fanOut: SentryServiceMap = {
  from: '2026-11-20T18:00:00Z',
  to: '2026-11-20T18:15:00Z',
  window_minutes: 15,
  nodes: [
    node('shop-web', 1000, 20),
    node('catalog-api', 600, 3),
    node('checkout-api', 300, 18),
    node('auth-api', 100),
    node('payments-worker', 280, 50),
    node('postgres', 1500, 0, 'external')
  ],
  edges: [
    edge('shop-web', 'catalog-api', 600, 3, 120),
    edge('shop-web', 'checkout-api', 300, 18, 380),
    edge('shop-web', 'auth-api', 100, 0, 40),
    edge('checkout-api', 'payments-worker', 280, 50, 900),
    edge('catalog-api', 'postgres', 1200, 0, 18, 'db'),
    edge('checkout-api', 'postgres', 300, 0, 25, 'db')
  ]
}

describe('service map model', () => {
  it('reads the period from the server bounds, else from its window', () => {
    expect(periodSeconds(fanOut)).toBe(900)
    expect(periodSeconds({ nodes: [], edges: [], window_minutes: 60 })).toBe(3600)
  })

  it('more calls make a heavier line, a quiet one stays visible', () => {
    expect(lineWeight(100, 100)).toBe(5.5)
    expect(lineWeight(25, 100)).toBe(3.5)
    expect(lineWeight(0, 100)).toBe(1.5)
  })

  it('one box of clients calls every service nobody on the map calls', () => {
    const m = buildServiceMap(fanOut)
    expect(m.entries.map((e) => e.nodeId)).toEqual(['shop-web'])
    expect(m.clients!.x).toBeLessThan(m.nodes.find((n) => n.id === 'shop-web')!.x)
    const two = buildServiceMap({ window_minutes: 60, nodes: [node('a', 5), node('b', 6)], edges: [] })
    expect(two.entries).toHaveLength(2)
    expect(two.width).toBeGreaterThan(two.clients!.x)
    expect(buildServiceMap({ window_minutes: 60, nodes: [], edges: [] }).clients).toBeNull()
  })

  it('«Look here first»: failures, the slow, the busy; one line is said once', () => {
    const list = hotList(buildServiceMap(fanOut))
    expect(list.map((h) => [h.edge.target, h.kinds])).toEqual([
      ['payments-worker', ['errors', 'slowest']],
      ['catalog-api', ['busiest']]
    ])
  })

  it('lays the services out left to right, the entry service first with its clients band', () => {
    const m = buildServiceMap(fanOut)
    const x = (id: string) => m.nodes.find((n) => n.id === id)!.x
    expect(x('shop-web')).toBeLessThan(x('checkout-api'))
    expect(x('checkout-api')).toBeLessThan(x('payments-worker'))
    expect(m.entries).toHaveLength(1)
    expect(m.entries[0]).toMatchObject({ nodeId: 'shop-web', count: 1000 })
    for (const n of m.nodes) {
      expect(n.x).toBeGreaterThanOrEqual(0)
      expect(n.x + n.w).toBeLessThanOrEqual(m.width)
      expect(n.y + n.h).toBeLessThanOrEqual(m.height)
    }
  })

  it('gives each line its caller share, error state and a 64-point path', () => {
    const m = buildServiceMap(fanOut)
    const e = (s: string, t: string) => m.edges.find((x) => x.source === s && x.target === t)!
    expect(e('shop-web', 'catalog-api').share).toBeCloseTo(0.6)
    expect(e('shop-web', 'auth-api').share).toBeCloseTo(0.1)
    expect(e('checkout-api', 'payments-worker').isErr).toBe(true)
    expect(e('shop-web', 'catalog-api').isErr).toBe(false)
    const line = e('shop-web', 'catalog-api')
    const s = m.nodes.find((n) => n.id === 'shop-web')!
    expect(line.d.startsWith(`M${(s.x + s.w).toFixed(1)} `)).toBe(true)
    expect(line.d.startsWith('M')).toBe(true)
  })

  it('tells a database from another external host and counts in/out', () => {
    const m = buildServiceMap(fanOut)
    const pg = m.nodes.find((n) => n.id === 'postgres')!
    expect(pg).toMatchObject({ external: true, kind: 'database', inCount: 1500 })
    const shop = m.nodes.find((n) => n.id === 'shop-web')!
    expect(shop).toMatchObject({ inCount: 1000, outCount: 1000 })
    expect(m.nodes.find((n) => n.id === 'payments-worker')!.hot).toBe(true)
  })

  it('#6549: a service\'s rate counts the same calls as «in N» beside it', () => {
    const m = buildServiceMap({ ...fanOut, nodes: [...fanOut.nodes.slice(0, 5), { ...node('postgres', 0, 0, 'external'), rpm: 0 }] })
    // 1500 calls in over 15 minutes, though the server counts 0 transactions there.
    expect(m.nodes.find((n) => n.id === 'postgres')).toMatchObject({ inCount: 1500, rpm: 100 })
  })

  it('marks the three hot spots', () => {
    const m = buildServiceMap(fanOut)
    const of = (k: string) => m.hotSpots.find((h) => h.kind === k)?.edgeId
    expect(of('busiest')).toBe('shop-web→catalog-api:http')
    expect(of('errors')).toBe('checkout-api→payments-worker:http')
    expect(of('slowest')).toBe('checkout-api→payments-worker:http')
  })

  it('needs 20 calls before a line is «most errors»', () => {
    const m = buildServiceMap({ ...fanOut, edges: [edge('a', 'b', 2, 1), edge('a', 'c', 40, 2)], nodes: [] })
    expect(hotSpots(m.edges, m.entries).find((h) => h.kind === 'errors')?.edgeId).toBe('a→c:http')
  })

  it('lights a service with its callers and callees, or a line with its ends', () => {
    const m = buildServiceMap(fanOut)
    const lit = litPart(m, { kind: 'node', id: 'checkout-api' })!
    expect([...lit.nodes].sort()).toEqual(['checkout-api', 'payments-worker', 'postgres', 'shop-web'])
    expect(lit.edges.has('shop-web→catalog-api:http')).toBe(false)
    const one = litPart(m, { kind: 'edge', id: 'shop-web→auth-api:http' })!
    expect([...one.nodes].sort()).toEqual(['auth-api', 'shop-web'])
    expect(litPart(m, null)).toBeNull()
    expect(litPart(m, { kind: 'node', id: 'gone' })).toBeNull()
  })

  it('lists Uses and Used for the drawer, biggest first', () => {
    const m = buildServiceMap(fanOut)
    const c = serviceCalls(m, 'checkout-api')
    expect(c.uses.map((r) => r.service)).toEqual(['postgres', 'payments-worker'])
    expect(c.used).toEqual([expect.objectContaining({ service: 'shop-web', count: 300, errors: 18 })])
    expect(serviceCalls(m, 'shop-web').entryCount).toBe(1000)
    expect(boundsOf(m, ['shop-web', 'auth-api'])!.w).toBeGreaterThan(0)
    expect(boundsOf(m, [])).toBeNull()
  })

  it('draws an edge to a node the server did not list as an external one', () => {
    const m = buildServiceMap({ window_minutes: 60, nodes: [node('a', 5)], edges: [edge('a', 'redis', 9, 0, 2, 'cache')] })
    expect(m.nodes.find((n) => n.id === 'redis')).toMatchObject({ external: true, kind: 'external' })
  })

  it.each([
    ['two services that call each other', [edge('a', 'b', 50), edge('b', 'a', 50)], ['', '']],
    ['two kinds of calls the same way', [edge('a', 'b', 50), edge('a', 'b', 50, 0, 100, 'queue')], ['http', 'queue']]
  ])('%s: two paths, and both labels can be read and pressed', (_, edges, kinds) => {
    const [one, two] = buildServiceMap({ window_minutes: 60, nodes: [node('a', 100), node('b', 100)], edges }).edges
    expect(one.d).not.toBe(two.d)
    // A label is 18 px high and up to 64 px wide.
    expect(Math.abs(one.label.y - two.label.y) >= 18 || Math.abs(one.label.x - two.label.x) >= 64).toBe(true)
    expect([one.kind, two.kind]).toEqual(kinds)
  })

  const calls = (...pairs: string[]) =>
    pairs.map((pair) => {
      const [source, target, op = 'http'] = pair.split(' ')
      return edge(source, target, 50, 0, 100, op)
    })
  it.each([
    ['a service calls four, one calls back', calls('web a', 'web b', 'web c', 'web d', 'b web')],
    ['a pair both ways and by queue, with a neighbour', calls('web a', 'web b', 'b web', 'web b queue')],
    ['no pairs, a long line between', calls('s0 s1', 's1 s2', 's1 s3', 's1 s4', 's4 s5', 's2 s6', 's3 s7', 's0 s6')]
  ])('%s: no label covers another', (_, edges) => {
    const ids = [...new Set(edges.flatMap((e) => [e.source, e.target]))]
    const lines = buildServiceMap({ window_minutes: 60, nodes: ids.map((id) => node(id, 100)), edges }).edges
    const covered = lines.flatMap((a, i) =>
      lines
        .slice(i + 1)
        .filter((b) => Math.abs(a.label.y - b.label.y) < 18 && Math.abs(a.label.x - b.label.x) < 51)
        .map((b) => `${a.id} and ${b.id}`)
    )
    expect(covered).toEqual([])
  })

  it('formats numbers the way the labels show them', () => {
    expect(formatMs(1900)).toBe('1.9 s')
    expect(formatMs(380)).toBe('380 ms')
    expect(formatMs(null)).toBe('—')
    expect(formatPercent(0.6)).toBe('60%')
    expect(formatPercent(0.005)).toBe('0.5%')
  })
})
