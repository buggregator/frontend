import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { setShell } from '@/shared/lib/shell'
import { useEventsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import type { SentryServiceMap } from '../../types'
import ServiceMap from './service-map.vue'

const getServiceMap = vi.fn()
const getServiceMapEdge = vi.fn()

vi.mock('../../lib/use-sentry-requests', () => ({
  useSentryRequests: () => ({ getServiceMap, getServiceMapEdge })
}))

const edge = (source: string, target: string, count: number, errors: number, p95: number, traces = 0) => ({
  source,
  target,
  op_type: 'http',
  request_count: count,
  error_count: errors,
  error_rate: errors / count,
  avg_duration_ms: p95,
  p95_duration_ms: p95,
  trace_count: traces || count,
  traces: Array.from({ length: Math.min(20, traces || count) }, (_, i) => ({
    trace_id: `t${source}${i}`.padEnd(32, '0'),
    start_ts: '2026-11-20T18:05:00Z',
    duration_ms: 300,
    is_error: i === 0 && errors > 0
  }))
})
const node = (id: string, count: number, errors = 0, kind = 'service') => ({
  id,
  label: id,
  kind,
  request_count: count,
  error_count: errors,
  error_rate: count ? errors / count : 0,
  rpm: count / 15,
  avg_duration_ms: 100,
  p95_duration_ms: 300
})

const stand: SentryServiceMap = {
  from: '2026-11-20T18:00:00Z',
  to: '2026-11-20T18:15:00Z',
  window_minutes: 15,
  nodes: [node('shop-web', 30, 10), node('checkout-api', 60, 10), node('payments-worker', 90), node('payments.example', 30, 0, 'external')],
  edges: [
    edge('shop-web', 'checkout-api', 30, 10, 338),
    edge('checkout-api', 'payments-worker', 30, 10, 303, 45),
    edge('payments-worker', 'payments.example', 30, 0, 900)
  ]
}

const render = async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/sentry/traces', name: RouteName.SentryTraces, component: { render: () => null } },
      { path: '/sentry/traces/:traceId', name: RouteName.SentryTraceDetail, component: { render: () => null } }
    ]
  })
  await router.push('/sentry/traces')
  await router.isReady()
  const w = mount(ServiceMap, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return w
}

describe('ServiceMap (#6533, design #12459)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    window.localStorage.clear()
    getServiceMap.mockReset().mockResolvedValue(stand)
    getServiceMapEdge.mockReset()
  })

  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('draws every service with its calls, and every line with its p95', async () => {
    const w = await render()
    expect(w.findAll('button.svc-map__node')).toHaveLength(4)
    expect(w.get('[data-test="svc-node-shop-web"]').text()).toBe('shop-web30, 33% fail')
    expect(w.get('[data-test="svc-node-payments.example"]').text()).toContain('30 calls')
    expect(w.get('[data-test="svc-node-payments.example"]').classes()).toContain('svc-map__node--external')
    expect(w.get('[data-test="svc-clients"]').text()).toContain('clients')

    const line = w.get('[data-test="svc-edge-checkout-api-payments-worker"]')
    expect(line.text()).toBe('303 ms')
    expect(line.attributes('aria-label')).toBe('checkout-api to payments-worker: 30 calls, 100% of checkout-api, 33% failed, p95 303 ms')
    expect(line.classes()).toContain('svc-map__label--err')
  })

  it('nothing moves: no canvas, no button to pause it', async () => {
    const w = await render()
    expect(w.find('canvas').exists()).toBe(false)
    expect(w.text()).not.toContain('Pause')
  })

  it('«Look here first» names the lines that fail, are slow and are busy', async () => {
    const w = await render()
    const rows = w.findAll('[data-test="svc-hot-spots"] .svc-map__hot').map((r) => r.text().replace(/\s+/g, ' '))
    expect(rows).toEqual([
      expect.stringContaining('33% of 30 calls fail'),
      expect.stringContaining('payments-worker to payments.example the slowest, p95 900 ms')
    ])
    await w.get('.svc-map__hot').trigger('click')
    expect(w.get('.svc-map__hot').attributes('aria-pressed')).toBe('true')
    expect(w.find('[data-test="svc-drawer"]').exists()).toBe(true)
  })

  it('a service click opens its panel with «Called by», «Calls» and its traces; the rest dims; Esc clears', async () => {
    const w = await render()
    await w.get('[data-test="svc-node-checkout-api"]').trigger('click')
    const drawer = w.get('[data-test="svc-drawer"]')
    expect(drawer.findAll('h4').map((h) => h.text())).toEqual(['Called by', 'Calls'])
    expect(drawer.findAll('.svc-drawer__name').map((r) => r.text())).toEqual(['shop-web', 'payments-worker'])
    expect(w.get('[data-test="svc-drawer-traces"]').attributes('href')).toBe('/sentry/traces?service=checkout-api')
    expect(w.get('[data-test="svc-node-payments.example"]').classes()).toContain('is-dim')
    expect(w.get('[data-test="svc-node-shop-web"]').classes()).not.toContain('is-dim')

    await w.get('[data-test="service-map"]').trigger('keydown', { key: 'Escape' })
    expect(w.find('[data-test="svc-drawer"]').exists()).toBe(false)
  })

  it('#6549: closing the panel puts focus back on the service that opened it', async () => {
    const w = await render()
    const node = w.get('[data-test="svc-node-checkout-api"]')
    ;(node.element as HTMLElement).focus()
    await node.trigger('click')
    await w.get('[aria-label="Close the panel"]').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(node.element)
  })

  it('a line opened from a row of the panel takes the focus, Esc gives it back to the service', async () => {
    const w = await render()
    const box = w.get<HTMLElement>('[data-test="svc-node-checkout-api"]')
    box.element.focus()
    await box.trigger('click')
    const row = w.get<HTMLElement>('.svc-drawer__row')
    row.element.focus()
    await row.trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(w.get('.svc-drawer__title').element)
    await w.get('.svc-drawer__title').trigger('keydown', { key: 'Escape' })
    await flushPromises()
    expect(w.find('[data-test="svc-drawer"]').exists()).toBe(false)
    expect(document.activeElement).toBe(box.element)
  })

  it('the open service leaves the map: the panel closes, the focus stays on the map', async () => {
    const w = await render()
    const box = w.get<HTMLElement>('[data-test="svc-node-checkout-api"]')
    box.element.focus()
    await box.trigger('click')
    getServiceMap.mockResolvedValueOnce({ ...stand, nodes: [node('fresh-api', 5)], edges: [] })
    useEventsStore().setPeriod('1h')
    await flushPromises()
    expect(w.find('[data-test="svc-drawer"]').exists()).toBe(false)
    expect(document.activeElement).toBe(w.get('.svc-map__scroller').element)
  })

  it('a refresh that fails keeps the map and says so, until one succeeds', async () => {
    const w = await render()
    getServiceMap.mockRejectedValueOnce(new Error('Request failed: 500'))
    useEventsStore().setPeriod('1h')
    await flushPromises()
    expect(w.findAll('button.svc-map__node')).toHaveLength(4)
    await w.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(false)
    expect(document.activeElement).toBe(w.get('.svc-map__scroller').element)
  })

  it('an empty period, then one that fails: the error, not «nothing here»', async () => {
    getServiceMap.mockResolvedValueOnce({ nodes: [], edges: [], window_minutes: 60 })
    const w = await render()
    getServiceMap.mockRejectedValueOnce(new Error('Request failed: 500'))
    useEventsStore().setPeriod('1h')
    await flushPromises()
    expect(w.text()).toContain('Could not load the service map')
  })

  it('a few failures of many calls are no red dot', async () => {
    getServiceMap.mockResolvedValue({ ...stand, edges: [edge('shop-web', 'checkout-api', 1000, 3, 300)] })
    expect((await render()).find('.svc-map__dot--err').exists()).toBe(false)
  })

  it('a line click lists its traces, and loads the rest on demand', async () => {
    getServiceMapEdge.mockResolvedValue({ total: 45, traces: [{ trace_id: 'more'.padEnd(32, '0'), start_ts: '2026-11-20T18:06:00Z', duration_ms: 10, is_error: false }] })
    const w = await render()
    await w.get('[data-test="svc-edge-checkout-api-payments-worker"]').trigger('click')
    const drawer = w.get('[data-test="svc-drawer"]')
    expect(drawer.findAll('.svc-drawer__trace')).toHaveLength(20)
    expect(drawer.text()).toContain('25 left')
    await drawer.get('[data-test="svc-drawer-more"]').trigger('click')
    await flushPromises()
    expect(getServiceMapEdge).toHaveBeenCalledWith(expect.objectContaining({ source: 'checkout-api', target: 'payments-worker', offset: '20' }))
    expect(w.findAll('.svc-drawer__trace')).toHaveLength(21)
  })

  it('reviewer #361: an older map reply that lands last does not replace the newer one', async () => {
    const w = await render()
    const deferred = () => {
      let resolve!: (v: SentryServiceMap) => void
      return { promise: new Promise<SentryServiceMap>((r) => (resolve = r)), resolve: (v: SentryServiceMap) => resolve(v) }
    }
    const slow = deferred()
    const fast = deferred()
    getServiceMap.mockReturnValueOnce(slow.promise).mockReturnValueOnce(fast.promise)
    const store = useEventsStore()
    store.setPeriod('7d')
    await flushPromises()
    store.setPeriod('15m')
    await flushPromises()

    const only = { ...stand, nodes: [node('fresh-api', 5)], edges: [] }
    fast.resolve(only)
    await flushPromises()
    slow.resolve(stand)
    await flushPromises()
    expect(w.find('[data-test="svc-node-fresh-api"]').exists()).toBe(true)
    expect(w.find('[data-test="svc-node-shop-web"]').exists()).toBe(false)
  })

  it('reviewer #361: «Show more» for one line never lands in another, and survives a map refresh', async () => {
    let resolveMore!: (v: unknown) => void
    getServiceMapEdge.mockReturnValueOnce(new Promise((r) => (resolveMore = r)))
    const w = await render()
    await w.get('[data-test="svc-edge-checkout-api-payments-worker"]').trigger('click')
    await w.get('[data-test="svc-drawer-more"]').trigger('click')
    // Pick another line before the reply.
    await w.get('[data-test="svc-edge-shop-web-checkout-api"]').trigger('click')
    resolveMore({ total: 45, traces: [{ trace_id: 'late'.padEnd(32, '0'), start_ts: '2026-11-20T18:06:00Z', duration_ms: 10, is_error: false }] })
    await flushPromises()
    expect(w.findAll('.svc-drawer__trace')).toHaveLength(20)
    expect(w.text()).not.toContain('late00000000')

    // Back on the long line: one page more, a duplicate skipped, then a refresh keeps it.
    getServiceMapEdge.mockResolvedValueOnce({
      total: 46,
      traces: [
        { trace_id: 'tcheckout-api0'.padEnd(32, '0'), start_ts: '2026-11-20T18:05:00Z', duration_ms: 300, is_error: true },
        { trace_id: 'more'.padEnd(32, '0'), start_ts: '2026-11-20T18:06:00Z', duration_ms: 10, is_error: false }
      ]
    })
    await w.get('[data-test="svc-edge-checkout-api-payments-worker"]').trigger('click')
    await w.get('[data-test="svc-drawer-more"]').trigger('click')
    await flushPromises()
    expect(w.findAll('.svc-drawer__trace')).toHaveLength(21)
    expect(w.find('[data-test="svc-drawer-more"]').exists()).toBe(false)

    getServiceMap.mockResolvedValueOnce(structuredClone(stand))
    useEventsStore().setPeriod('1h')
    await flushPromises()
    expect(w.findAll('.svc-drawer__trace')).toHaveLength(21)
  })

  it('says so when the period has no calls, and offers a retry on an error', async () => {
    getServiceMap.mockResolvedValueOnce({ nodes: [], edges: [], window_minutes: 60 })
    const empty = await render()
    expect(empty.find('[data-test="svc-map-empty"]').exists()).toBe(true)
    empty.unmount()

    getServiceMap.mockRejectedValueOnce(new Error('Request failed: 500'))
    const failed = await render()
    expect(failed.text()).toContain('Could not load the service map')
  })

  it('is lower in a shell that has more above the page', async () => {
    const heightOf = async () => {
      const w = await render()
      const height = Number.parseFloat(w.get<HTMLElement>('.svc-map__scroller').element.style.maxHeight)
      w.unmount()
      return height
    }
    vi.stubGlobal('innerHeight', 1000)
    const usual = await heightOf()
    setShell({ component: {}, above: 32 })
    expect(await heightOf()).toBe(usual - 32)
    setShell(null)
    vi.unstubAllGlobals()
  })
})
