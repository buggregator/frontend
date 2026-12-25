import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, ref, shallowRef } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { providePageSides } from '@/shared/lib/shell'
import { useEventsStore, useSettingsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import { logLine, logsServer, monologEvent, type LogsReply } from '../../lib/test-utils'
import LogsPage from './logs-page.vue'

// The list of a field is a chunk of its own, fetched before the click.
beforeAll(() => import('@/shared/ui/fields/field-list.vue'))

vi.mock('@/widgets/ui', async () => ({
  // The real row: the page's specs read its lines.
  LogLineRow: (await import('@/widgets/ui/log-line-row/log-line-row.vue')).default,
  LogLineDetails: (await import('@/widgets/ui/log-line-row/log-line-details.vue')).default,
  PageFrame: (await import('@/widgets/ui/page-frame')).PageFrame,
  SetupGuide: { props: ['sectionId'], template: '<div :data-section="sectionId" />' },
  ObservabilityTabs: { props: { block: Boolean }, template: `<nav data-test="obs-tabs" :data-block="block ? 'yes' : 'no'" />` },
  OBSERVABILITY_PHONE_QUERY: '(max-width: 639px)',
  SetupHelpButton: {
    props: ['sectionId'],
    template: '<button data-test="setup-help" :data-section="sectionId">How to connect</button>'
  }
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

  // `beside`: the place of a shell that shows the opened line there.
  const render = async (path = '/logs', beside?: HTMLElement, isOn = ref(true)) => {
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
    const Page = defineComponent({
      components: { LogsPage },
      setup() {
        if (beside)
          providePageSides({
            isOn,
            places: { list: shallowRef(null), detail: shallowRef(beside) },
            used: { list: ref(0), detail: ref(0) }
          })
      },
      template: '<LogsPage />'
    })
    const wrapper = mount(Page, { global: { plugins: [router] }, attachTo: document.body })
    await flushPromises()
    return { wrapper, router }
  }

  it('lists lines of every source with the search marked and counts the matches by the title', async () => {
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
    expect(wrapper.get('[data-test="header-count"]').text()).toBe('23 of 1,671')
    expect(wrapper.findAll('mark').map((m) => m.text())).toContain('order')
    // The source control with its counts; a 0 stays clickable.
    const otel = wrapper.get('[data-test="logs-source-otel"]')
    expect(otel.get('.ui-seg__label').text()).toBe('OpenTelemetry')
    expect(otel.get('.ui-seg__count').text()).toBe('0')
    expect(wrapper.get('[data-test="logs-source-"] .ui-seg__count').text()).toBe('23')
    expect(otel.attributes('aria-disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('says the day where it changes, between the lines', async () => {
    const at = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()
    reply = { list: [logLine('a', { timestamp: at(0) }), logLine('b', { timestamp: at(1) }), logLine('c', { timestamp: at(1) })] }
    const { wrapper } = await render('/logs?window=all')
    const days = wrapper.findAll('[data-test="day-line"]')
    expect(days.map((d) => d.text())).toEqual([expect.stringMatching(/^Yesterday, /)])
    expect(days[0].element.nextElementSibling?.id).toBe('log-monolog-b')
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
    expect(reset.attributes('aria-label')).toBe('Reset 3 filters')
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
    expect(wrapper.get('[data-test="header-count"]').text()).toBe('2')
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

  it('no log at all: the setup guide of Logs, and no second way to it in the header', async () => {
    reply = { list: [], facets: {}, any: [] }
    const { wrapper } = await render()
    expect(wrapper.get('[data-test="logs-empty"]').attributes('data-section')).toBe('logs')
    expect(wrapper.find('[data-test="setup-help"]').exists()).toBe(false)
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

  it('paused: new lines wait, the header says so, Resume shows them', async () => {
    reply = { list: [logLine('a')], facets: {} }
    const { wrapper } = await render()
    const store = useEventsStore()
    store.pause()
    store.addList([monologEvent('n1'), monologEvent('n2')])
    await flushPromises()
    expect(wrapper.findAll('[role="listitem"]')).toHaveLength(1)
    const paused = wrapper.get('[data-test="pause-button"]')
    expect(paused.attributes('aria-label')).toBe('Paused, 2 new. Resume live updates')
    expect(paused.text()).toContain('2 new')
    await paused.trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[role="listitem"]')).toHaveLength(3)
    wrapper.unmount()
  })

  it('a new filter while paused loads the list, stays paused and counts from 0', async () => {
    reply = { list: [logLine('a')], facets: {} }
    const { wrapper } = await render()
    const store = useEventsStore()
    store.pause()
    store.addList([monologEvent('n1')])
    await wrapper.get('[data-test="logs-level-error"]').trigger('click')
    await flushPromises()
    expect(store.isPaused).toBe(true)
    expect(store.newWhilePaused).toBe(0)
    wrapper.unmount()
  })

  it('the lines of one request, opened from its trace, are a filter that can be taken off', async () => {
    reply = { list: [logLine('a')], facets: {} }
    const { wrapper, router } = await render('/logs?trace=4f2a9c1e77&window=all')
    const trace = wrapper.get('[data-test="filter-trace"]')
    expect(trace.text()).toContain('4f2a9c1e…')
    await trace.get('[data-test="picker-field-clear"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ window: 'all' })
    wrapper.unmount()
  })

  describe('with a place beside the page', () => {
    const press = async (key: string) => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      await flushPromises()
    }
    const openPage = async () => {
      Element.prototype.scrollIntoView = vi.fn()
      reply = { list: ['a', 'b', 'c'].map((id) => logLine(id, { body: `line ${id}` })), facets: {} }
      const beside = document.body.appendChild(document.createElement('aside'))
      const isWide = ref(true)
      const { wrapper } = await render('/logs', beside, isWide)
      return { wrapper, isWide, opened: () => beside.querySelector('[data-test="log-details"]')?.textContent ?? '' }
    }

    it('the newest line is open there, J goes on from it, a click picks another', async () => {
      const { wrapper, opened } = await openPage()
      expect(opened()).toContain('line a')
      expect(wrapper.findAll('[role="listitem"] [data-test="log-details"]')).toHaveLength(0)
      await press('j')
      expect(opened()).toContain('line b')
      await wrapper.findAll('[data-test="expandable-row-toggle"]')[2].trigger('click')
      expect(opened()).toContain('line c')
      await press('k')
      expect(opened()).toContain('line b')
      wrapper.unmount()
    })

    it('the line that was picked is unfolded when the window gets narrow, the newest by itself is not', async () => {
      const { wrapper, isWide, opened } = await openPage()
      const unfolded = () => wrapper.findAll('[role="listitem"] [data-test="log-details"]').map((el) => el.text())
      isWide.value = false
      await flushPromises()
      expect(unfolded()).toEqual([])
      isWide.value = true
      await flushPromises()
      await press('j')
      isWide.value = false
      await flushPromises()
      expect(unfolded()).toEqual([expect.stringContaining('line b')])
      isWide.value = true
      await flushPromises()
      expect(opened()).toContain('line b')
      wrapper.unmount()
    })

    it('a picked line folded by hand stays folded, until it is picked again', async () => {
      const { wrapper, isWide } = await openPage()
      const unfolded = () => wrapper.findAll('[role="listitem"] [data-test="log-details"]').length
      const resize = async (wide: boolean) => {
        isWide.value = wide
        await flushPromises()
      }
      const toggle = () => wrapper.findAll('[data-test="expandable-row-toggle"]')[1].trigger('click')
      await press('j')
      await resize(false)
      expect(unfolded()).toBe(1)
      await toggle()
      expect(unfolded()).toBe(0)
      await resize(true)
      await resize(false)
      expect(unfolded()).toBe(0)
      await resize(true)
      await toggle()
      await resize(false)
      expect(unfolded()).toBe(1)
      wrapper.unmount()
    })

    it('the focus goes along with J, so Enter stays on the opened line', async () => {
      const { wrapper, opened } = await openPage()
      const rows = wrapper.findAll<HTMLElement>('[data-test="expandable-row-toggle"]')
      rows[0].element.focus()
      await press('j')
      expect(document.activeElement).toBe(rows[1].element)
      await rows[1].trigger('keydown', { key: 'Enter' })
      expect(opened()).toContain('line b')
      wrapper.unmount()
    })

    it('a picked line does not stay when another project is chosen', async () => {
      const { wrapper, opened } = await openPage()
      await press('j')
      expect(opened()).toContain('line b')
      reply = { list: [logLine('z', { body: 'line z' })], facets: {} }
      useEventsStore().setActiveProjectKey('other')
      await flushPromises()
      expect(opened()).toContain('line z')
      wrapper.unmount()
    })

    it('a new line takes the place of the newest, not of a picked one', async () => {
      const { wrapper, opened } = await openPage()
      const store = useEventsStore()
      store.addList([monologEvent('n1', {}, { timestamp: 1795352460 })])
      await flushPromises()
      expect(opened()).toContain('line n1')
      await press('j')
      expect(opened()).toContain('line a')
      store.addList([monologEvent('n2', {}, { timestamp: 1795352520 })])
      await flushPromises()
      expect(opened()).toContain('line a')
      wrapper.unmount()
    })
  })
})
