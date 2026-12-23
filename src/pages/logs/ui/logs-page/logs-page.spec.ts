import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useEventsStore, useSettingsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import { logLine, logsServer, monologEvent, type LogsReply } from '../../lib/test-utils'
import LogsPage from './logs-page.vue'

// '' = the server has no OTLP/gRPC port (off, or an older server).
const otlpGrpc = vi.hoisted(() => ({ url: '' }))

// The list of a field is a chunk of its own, fetched before the click.
beforeAll(() => import('@/shared/ui/fields/field-list.vue'))

vi.mock('@/widgets/ui', async () => ({
  // The real row: the page's specs read its lines.
  LogLineRow: (await import('@/widgets/ui/log-line-row/log-line-row.vue')).default,
  LayoutBase: { template: '<div><slot name="header" /><slot /></div>' },
  LayoutSidebar: { template: '<nav />' },
  ObservabilityTabs: { props: { block: Boolean }, template: `<nav data-test="obs-tabs" :data-block="block ? 'yes' : 'no'" />` },
  OBSERVABILITY_PHONE_QUERY: '(max-width: 639px)',
  SetupHelpButton: {
    props: ['sectionId'],
    template: '<button data-test="setup-help" :data-section="sectionId">How to set up</button>'
  },
  useSetupValues: () => ({
    otlp: computed(() => ({ grpc: otlpGrpc.url, http: '', project: '' })),
    values: computed(() => ({
      host: 'localhost',
      monolog_port: '9913',
      http_port: '8000',
      project: 'default'
    }))
  })
}))

// The Sentry/OTel log notices: the page's handler, called by the test.
const notices: (() => void)[] = []
vi.mock('@/entities/sentry/lib', async (importOriginal) => {
  const { computed } = await import('vue')
  return {
    ...(await importOriginal<typeof import('@/entities/sentry/lib')>()),
    onSentryEvent: (fn: () => void) => notices.push(fn),
    // Every trace is stored here; the rule itself is the row's test.
    useKnownTrace: () => computed(() => true)
  }
})

describe('LogsPage', () => {
  let reply: LogsReply
  const fetchMock = vi.fn(logsServer(() => reply))

  beforeEach(() => {
    setActivePinia(createPinia())
    useSettingsStore().availableEvents = ['monolog', 'sentry']
    useEventsStore().setActiveProjectKey('default')
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockClear()
    notices.length = 0
    reply = {}
  })
  afterEach(() => vi.unstubAllGlobals())

  const render = async (path = '/logs') => {
    const page = { template: '<div/>' }
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: RouteName.Home, component: page },
        { path: '/logs', name: RouteName.Logs, component: page },
        { path: '/sentry/traces/:traceId', name: RouteName.SentryTraceDetail, component: page }
      ]
    })
    await router.push(path)
    const wrapper = mount(LogsPage, { global: { plugins: [router] }, attachTo: document.body })
    await flushPromises()
    return { wrapper, router }
  }

  it('lists lines of every source with the search marked and sums up the matches', async () => {
    reply = {
      list: [
        logLine('a', { body: 'Charging card for order' }),
        logLine('b', { source: 'sentry', body: 'Order placed', trace_id: 'tr9' }),
        logLine('c', { source: 'otel', body: 'order shipped' })
      ],
      facets: {
        source: { monolog: 20, sentry: 3, otel: 0 },
        level: { info: 23, error: 0 },
        channel: { app: 20 },
        service: { 'checkout-api': 3 }
      },
      base: { level: { info: 1600, error: 71 } }
    }
    const { wrapper } = await render('/logs?q=order')
    const rows = wrapper.findAll('[role="listitem"]')
    expect(rows).toHaveLength(3)
    expect(rows.map((r) => r.get('[data-test="log-source"]').text())).toEqual([
      'Monolog',
      'Sentry',
      'OTel'
    ])
    expect(rows[1].get('[data-test="log-trace-link"]').attributes('href')).toBe(
      '/sentry/traces/tr9'
    )
    expect(wrapper.get('[data-test="logs-summary"]').text().replace(/\s+/g, ' ')).toBe(
      '23 matches for order in the last hour · of 1,671 lines'
    )
    expect(wrapper.findAll('mark').map((m) => m.text())).toContain('order')
    // The source control with its counts; a 0 stays clickable.
    const otel = wrapper.get('[data-test="logs-source-otel"]')
    expect(otel.get('.ui-seg__label').text()).toBe('OpenTelemetry')
    expect(otel.get('.ui-seg__count').text()).toBe('0')
    expect(wrapper.get('[data-test="logs-source-"] .ui-seg__count').text()).toBe('23')
    expect(otel.attributes('aria-disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('the source control, a level chip and the channel / service pick go into the URL', async () => {
    reply = {
      list: [logLine('a')],
      facets: {
        level: { debug: 3 },
        channel: { app: 1 },
        service: { 'checkout-api': 2 }
      }
    }
    const { wrapper, router } = await render()
    await wrapper.get('[data-test="logs-source-sentry"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.source).toEqual(['sentry'])
    expect(wrapper.get('[data-test="logs-source-sentry"]').attributes('aria-pressed')).toBe('true')
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('source=sentry'))).toBe(true)

    // The first level leaves only it, the next one adds.
    await wrapper.get('[data-test="logs-level-error"]').trigger('click')
    await flushPromises()
    expect([router.currentRoute.value.query.level].flat()).toEqual(['error'])
    await wrapper.get('[data-test="logs-level-fatal"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.level).toEqual(['error', 'fatal'])

    await wrapper.get('[data-test="filter-origin"] button').trigger('click')
    await flushPromises()
    const values = () => wrapper.findAll('[data-test="field-list"] [role="option"]')
    // Channels, then services.
    expect(values().map((o) => o.attributes('data-value'))).toEqual(['app', 'checkout-api'])
    await values()[1].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.service).toBe('checkout-api')
    // A new pick replaces the old one, a channel this time.
    await values()[0].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.channel).toBe('app')
    expect(router.currentRoute.value.query.service).toBeUndefined()

    await wrapper.get('[data-test="logs-source-"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.source).toBeUndefined()
    wrapper.unmount()
  })

  it('Reset takes search, source and level off in one step, and they can come back', async () => {
    reply = { list: [logLine('a')], facets: {} }
    const { wrapper, router } = await render('/logs?q=order&source=sentry&level=error&window=24h')
    const before = router.currentRoute.value.query
    const reset = wrapper.get('[data-test="filter-reset"]')
    expect(reset.text()).toContain('Reset 3 filters')
    await reset.trigger('click')
    await flushPromises()
    // The period is no filter: it stays.
    expect(router.currentRoute.value.query).toEqual({ window: '24h' })

    await wrapper.get('[data-test="filter-restore"]').trigger('click')
    await flushPromises()
    const after = router.currentRoute.value.query
    expect(after.q).toBe(before.q)
    expect([after.source].flat()).toEqual(['sentry'])
    expect([after.level].flat()).toEqual(['error'])
    wrapper.unmount()
  })

  it('an old link with Monolog level names shows the shared levels', async () => {
    reply = { list: [logLine('a', { level: 'warn' })], facets: {} }
    const { wrapper } = await render('/logs?level=warning&level=critical')
    expect(wrapper.get('[data-test="logs-level-warn"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-test="logs-level-fatal"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-test="logs-level-info"]').attributes('aria-pressed')).toBe('false')
    expect(
      fetchMock.mock.calls.some(([u]) => decodeURIComponent(String(u)).includes('level=warn,fatal'))
    ).toBe(true)
    wrapper.unmount()
  })

  it('a server without facets and histogram: the lines, no counts, no chart', async () => {
    reply = { list: [logLine('a'), logLine('b')], total: 2, noStats: true }
    const { wrapper } = await render()
    expect(wrapper.findAll('[role="listitem"]')).toHaveLength(2)
    expect(wrapper.find('.choice-chips__count, .ui-seg__count').exists()).toBe(false)
    expect(wrapper.get('[data-test="logs-summary"]').text().replace(/\s+/g, ' ')).toBe(
      '2 lines in the last hour'
    )
    wrapper.unmount()
  })

  it('a row unfolds on Enter with the lines of its request', async () => {
    reply = { list: [logLine('a', { trace_id: 'tr1' })], facets: {} }
    const { wrapper } = await render()
    await wrapper.get('[data-test="expandable-row-toggle"]').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(wrapper.find('[data-test="log-same-request"]').exists()).toBe(true)
    expect(wrapper.get('[data-test="log-trace-logs"]').attributes('href')).toBe(
      '/logs?trace=tr1&window=all'
    )
    wrapper.unmount()
  })

  it('no log at all: «No logs yet» with how to send them from Monolog, OTel and Sentry', async () => {
    reply = { list: [], facets: {}, any: [] }
    const { wrapper } = await render()
    const empty = wrapper.get('[data-test="logs-empty"]')
    expect(empty.text()).toContain('No logs yet')
    expect(empty.get('[data-test="logs-setup-monolog"]').text()).toContain('localhost:9913')
    expect(empty.get('[data-test="logs-setup-otel"]').text()).toContain(
      'http://localhost:8000/v1/logs'
    )
    expect(empty.get('[data-test="logs-setup-sentry"]').text()).toContain(
      'http://sentry@localhost:8000/default'
    )
    expect(
      empty.findAll('[data-test="setup-help"]').map((b) => b.attributes('data-section'))
    ).toEqual(['monolog', 'sentry'])
    wrapper.unmount()
  })

  it.each(['http://localhost:4317', ''])('no log at all: the OTLP/gRPC endpoint «%s» only when the port is on', async (url) => {
    otlpGrpc.url = url
    reply = { list: [], facets: {}, any: [] }
    const { wrapper } = await render()
    const otel = wrapper.get('[data-test="logs-setup-otel"]')
    expect(otel.text().includes('gRPC')).toBe(!!url)
    expect(otel.findAll('code').map((c) => c.text())).toEqual(['http://localhost:8000/v1/logs', url].filter(Boolean))
    otlpGrpc.url = ''
    wrapper.unmount()
  })

  it('nothing matches: says so and clears the filters', async () => {
    reply = { list: [], facets: {}, any: [{}] }
    const { wrapper, router } = await render('/logs?q=nope&channel=app&source=otel')
    const panel = wrapper.get('[data-test="logs-no-match"]')
    expect(panel.text()).toContain('No lines match')
    await panel.get('button').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({})
    wrapper.unmount()
  })

  it('a failed load shows the error and tries again', async () => {
    reply = { status: 500 }
    const { wrapper } = await render()
    expect(wrapper.get('[role="alert"]').text()).toContain('Could not load the logs')
    reply = { list: [logLine('a')], facets: {} }
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    await flushPromises()
    expect(wrapper.findAll('[role="listitem"]')).toHaveLength(1)
    wrapper.unmount()
  })

  it('live: a Monolog line over the WebSocket and Sentry logs on their notice go in by time', async () => {
    reply = { list: [logLine('a')], facets: {} }
    const { wrapper } = await render()
    // 13:00:10 UTC, at once; the Sentry line of 13:00:05 comes later.
    useEventsStore().addList([
      monologEvent('m1', { message: 'from socket' }, { timestamp: 1795352410 })
    ])
    reply = {
      list: [
        logLine('s1', {
          source: 'sentry',
          body: 'from sentry',
          timestamp: '2026-11-22T13:00:05.000Z'
        }),
        logLine('a')
      ],
      facets: {}
    }
    notices.forEach((fn) => fn())
    await flushPromises()
    const ids = wrapper
      .findAll('[role="listitem"]')
      .map((r) => r.get('[data-test="log-message"]').text())
    expect(ids).toEqual(['from socket', 'from sentry', 'line a'])
    wrapper.unmount()
  })

  it('paused: counts the new lines and the matching ones, shows them on request', async () => {
    reply = { list: [logLine('a', { level: 'error' })], facets: {} }
    const { wrapper } = await render('/logs?level=error')
    await wrapper.get('.pause-btn').trigger('click')
    useEventsStore().addList([monologEvent('n1'), monologEvent('n2', { level: 400 })])
    reply = { list: [logLine('s1', { source: 'sentry', level: 'error' })], facets: {} }
    notices.forEach((fn) => fn())
    await flushPromises()
    const bar = wrapper.get('[data-test="logs-paused"]')
    expect(bar.text()).toContain('3 new lines while paused (2 match)')
    await bar.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[role="listitem"]')).toHaveLength(3)
    expect(wrapper.get('[data-test="logs-paused"]').text()).toBe('')
    wrapper.unmount()
  })
})
