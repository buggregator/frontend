import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useEventsStore, useSettingsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import TracesPage from './traces-page.vue'

// The list of a field is a chunk of its own, fetched before the click.
beforeAll(() => import('@/shared/ui/fields/field-list.vue'))

vi.mock('@/widgets/ui', async () => ({
  PageFrame: (await import('@/widgets/ui/page-frame')).PageFrame,
  ObservabilityTabs: { props: { block: Boolean }, template: `<nav data-test="obs-tabs" :data-block="block ? 'yes' : 'no'" />` },
  OBSERVABILITY_PHONE_QUERY: '(max-width: 639px)',
  SetupHelpButton: { template: '<button />' },
  SetupGuide: { props: ['sectionId'], template: '<div data-test="setup-guide">{{ sectionId }}</div>' }
}))

// The live trace events: the page's handler, called by the test.
const sentryHandlers: Array<() => void> = []
vi.mock('@/entities/sentry/lib/use-sentry-events-bus', () => ({
  onSentryEvent: (fn: () => void) => sentryHandlers.push(fn)
}))

vi.mock('@/entities/sentry/ui/service-map', () => ({
  ServiceMap: { template: '<div data-test="service-map-stub" />' }
}))

const trace = (id: string) => ({
  trace_id: id,
  transaction_name: 'POST /orders',
  op: 'http.server',
  status: 'ok',
  duration_ms: 3009,
  span_count: 5,
  error_count: 0,
  services: ['gateway'],
  sources: ['otel'],
  received_at: '2026-12-10T10:00:00Z'
})

describe('TracesPage (#9245)', () => {
  let list: unknown[]
  const urls: URL[] = []
  const fetchMock = vi.fn((url: string) => {
    const u = new URL(url, 'http://x')
    urls.push(u)
    return Promise.resolve(
      new Response(JSON.stringify({ data: list, meta: { total: list.length } }), {
        headers: { 'Content-Type': 'application/json' }
      })
    )
  })
  const traceCalls = () => urls.filter((u) => u.pathname.endsWith('/traces'))

  beforeEach(() => {
    setActivePinia(createPinia())
    useEventsStore().setActiveProjectKey('default')
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockClear()
    urls.length = 0
    sentryHandlers.length = 0
    list = []
  })
  afterEach(() => vi.unstubAllGlobals())

  const screen = (width: number) =>
    vi.stubGlobal('matchMedia', (query: string) => {
      const min = /min-width:\s*(\d+)px/.exec(query)
      const max = /max-width:\s*(\d+)px/.exec(query)
      const matches = (!min || width >= Number(min[1])) && (!max || width <= Number(max[1]))
      return { matches, media: query, addEventListener: () => {}, removeEventListener: () => {} }
    })

  const render = async (path = '/traces') => {
    const page = { template: '<div/>' }
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: RouteName.Home, component: page },
        { path: '/traces', name: RouteName.Traces, component: page },
        { path: '/logs', name: RouteName.Logs, component: page },
        { path: '/sentry/traces/:traceId', name: RouteName.SentryTraceDetail, component: page }
      ]
    })
    await router.push(path)
    const w = mount(TracesPage, { global: { plugins: [router] }, attachTo: document.body })
    await flushPromises()
    await vi.dynamicImportSettled()
    await flushPromises()
    return { w, router }
  }

  const pick = async (w: Awaited<ReturnType<typeof render>>['w'], field: string, value: string) => {
    await w.get(`[data-test="${field}"] button`).trigger('click')
    await flushPromises()
    await w.get(`[data-test="${field}"] [data-value="${value}"]`).trigger('click')
  }

  it('sends the URL filters with the request', async () => {
    await render('/traces?source=otel&q=/orders&slower=500&service=mailer')
    // The unified endpoint of every source (#9258).
    expect(traceCalls().at(-1)!.pathname).toBe('/api/traces')
    const q = traceCalls().at(-1)!.searchParams

    expect(q.get('source')).toBe('otel')
    expect(q.get('name')).toBe('/orders')
    expect(q.get('min_duration')).toBe('500')
    expect(q.get('service')).toBe('mailer')
  })

  it('lists the traces with a total', async () => {
    list = [trace('t1'), trace('t2')]
    const { w } = await render()

    expect(w.findAll('[data-test="trace-row"]')).toHaveLength(2)
    expect(w.get('[data-test="header-count"]').text()).toBe('2')
  })

  // Its own guide: OTLP and Sentry SDKs with tracing on (#9320).
  it('nothing at all: the traces setup guide', async () => {
    const { w } = await render()
    expect(w.get('[data-test="traces-empty"]').text()).toBe('traces')
  })

  it('filters that match nothing: says so and clears them', async () => {
    const { w, router } = await render('/traces?slower=2000&service=api')
    expect(w.find('[data-test="traces-empty"]').exists()).toBe(false)
    expect(w.get('[data-test="filter-slower"]').text()).toContain('2 s')
    expect(w.get('[data-test="filter-service"]').text()).toContain('api')

    await w.get('[data-test="traces-no-match"] button').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({})
  })

  // #9237: the server's has_errors and sort.
  it('«Failed» and the order go to the URL and the request', async () => {
    list = [trace('t1')]
    const { w, router } = await render()
    const errors = w.get('[data-test="traces-errors"]')
    expect(errors.attributes('aria-pressed')).toBe('false')

    await errors.trigger('click')
    await flushPromises()
    await pick(w, 'traces-sort', 'duration')
    await flushPromises()

    expect(router.currentRoute.value.query).toMatchObject({ errors: '1', sort: 'duration' })
    expect(w.get('[data-test="traces-errors"]').attributes('aria-pressed')).toBe('true')
    const q = traceCalls().at(-1)!.searchParams
    expect(q.get('has_errors')).toBe('1')
    expect(q.get('sort')).toBe('duration')
  })

  it('the service map is a view of the page, in the URL; the filters of the list wait', async () => {
    list = [trace('t1')]
    const { w, router } = await render('/traces?q=/orders')
    await w.get('[data-test="traces-view-map"]').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.query).toEqual({ q: '/orders', view: 'map' })
    expect(w.find('[data-test="service-map-stub"]').exists()).toBe(true)
    expect(w.find('[data-test="trace-row"]').exists()).toBe(false)
    expect(w.find('[data-test="traces-errors"]').exists()).toBe(false)
    expect(w.find('[data-test="header-count"]').exists()).toBe(false)

    await w.get('[data-test="traces-view-list"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ q: '/orders' })
    expect(w.findAll('[data-test="trace-row"]')).toHaveLength(1)
  })

  it('a preview beside the list is a choice the browser keeps', async () => {
    window.localStorage.clear()
    list = [trace('t1'), trace('t2')]
    screen(1440)
    const first = await render()
    await first.w.get('[data-test="traces-preview"]').trigger('click')
    await flushPromises()
    // Turned on, it shows the first trace at once.
    expect(first.w.find('[data-test="trace-preview"]').exists()).toBe(true)
    first.w.unmount()

    const { w } = await render()
    expect(w.get('[data-test="traces-preview"]').attributes('aria-pressed')).toBe('true')
    await w.get('[data-test="trace-preview-close"]').trigger('click')
    await flushPromises()
    expect(w.find('[data-test="trace-preview"]').exists()).toBe(false)
    expect(w.get('[data-test="traces-preview"]').attributes('aria-pressed')).toBe('false')
    w.unmount()
  })

  it('the map does not read the list behind it; back to the list does', async () => {
    list = [trace('t1')]
    const { router } = await render('/traces?view=map')
    sentryHandlers.forEach((fn) => fn())
    await flushPromises()
    expect(traceCalls()).toHaveLength(0)
    await router.push('/traces')
    await flushPromises()
    expect(traceCalls()).toHaveLength(1)
  })

  it('a new trace does not take the preview away from the one being read', async () => {
    window.localStorage.setItem('traces_preview', 'true')
    list = [trace('t1'), trace('t2')]
    screen(1440)
    const { w } = await render()
    const shown = () => w.get('[data-test="trace-row"][aria-current="true"]').attributes('data-trace-id')
    expect(shown()).toBe('t1')
    list = [trace('t0'), ...list]
    sentryHandlers.forEach((fn) => fn())
    await flushPromises()
    expect(shown()).toBe('t1')
    // A busy list pushed it out: still there to read.
    list = [trace('t5'), trace('t4')]
    sentryHandlers.forEach((fn) => fn())
    await flushPromises()
    expect(w.findComponent({ name: 'TracePreviewPane' }).props('trace')).toMatchObject({ trace_id: 't1' })
    window.localStorage.clear()
    w.unmount()
  })

  it('Clear takes «with errors» off and keeps the order', async () => {
    const { w, router } = await render('/traces?errors=1&sort=duration')
    await w.get('[data-test="traces-no-match"] button').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ sort: 'duration' })
    expect(traceCalls().at(-1)!.searchParams.get('has_errors')).toBeNull()
  })

  it('«Slower than» goes to the URL', async () => {
    const { w, router } = await render()
    await pick(w, 'filter-slower', '1000')
    await flushPromises()
    expect(router.currentRoute.value.query.slower).toBe('1000')
  })

  // Menu variant C (#9246): the Traces tab of «Observability», a trace panel from 1280 px.
  describe('variant C', () => {
    beforeEach(() => {
      useSettingsStore().navVariant = 'c'
      list = [trace('t1'), trace('t2')]
    })

    it('1440 px: the tabs in the header; a click picks the trace for the panel, the page stays', async () => {
      screen(1440)
      const { w, router } = await render()
      expect(w.get('[data-test="obs-tabs"]').attributes('data-block')).toBe('no')

      await w.findAll('[data-test="trace-row"]')[1].trigger('click', { button: 0 })
      await flushPromises()
      expect(router.currentRoute.value.path).toBe('/traces')
      expect(w.get('[data-test="trace-preview"]').text()).toContain('POST /orders')
      expect(w.findAll('[data-test="trace-row"]')[1].attributes('aria-current')).toBe('true')

      await w.get('[data-test="trace-preview-close"]').trigger('click')
      await flushPromises()
      expect(w.find('[data-test="trace-preview"]').exists()).toBe(false)
      expect(document.activeElement).toBe(w.findAll('[data-test="trace-row"]')[1].element)
      w.unmount()
    })

    it('below 1280 px: no panel, a row opens the trace page', async () => {
      screen(1024)
      const { w, router } = await render()
      await w.findAll('[data-test="trace-row"]')[0].trigger('click', { button: 0 })
      await flushPromises()
      expect(w.find('[data-test="trace-preview"]').exists()).toBe(false)
      expect(router.currentRoute.value.name).toBe(RouteName.SentryTraceDetail)
      w.unmount()
    })

    it('phone: the tabs leave the header for a full-width track', async () => {
      screen(390)
      const { w } = await render()
      expect(w.findAll('[data-test="obs-tabs"]')).toHaveLength(1)
      expect(w.get('[data-test="obs-tabs"]').attributes('data-block')).toBe('yes')
      w.unmount()
    })
  })
})
