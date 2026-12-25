import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, ref, shallowRef } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { SentryMetricName } from '@/entities/sentry/types'
import { providePageSides } from '@/shared/lib/shell'
import { useEventsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import { metricChart, metricName } from '../../mocks'
import SentryMetricsPage from './sentry-metrics-page.vue'

const { api, live } = vi.hoisted(() => ({
  api: {
    getMetricNames: vi.fn(),
    getMetricCharts: vi.fn(),
    getMetrics: vi.fn(),
    getTraces: vi.fn()
  },
  live: { notify: () => {} }
}))
vi.mock('@/entities/sentry', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useSentryRequests: () => api,
  onSentryEvent: (callback: () => void) => (live.notify = callback)
}))
vi.mock('@/widgets/ui', () => ({ SetupGuide: { props: ['sectionId'], template: '<div :data-section="sectionId" />' } }))

const Stub = { template: '<i />' }
// `names`: the place of a shell that has the names beside the page.
const open = async (query = {}, names?: HTMLElement) => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: Stub },
      { path: '/trace/:traceId', name: RouteName.SentryTraceDetail, component: Stub }
    ]
  })
  await router.push({ path: '/', query })
  const Page = defineComponent({
    components: { SentryMetricsPage },
    setup() {
      if (names)
        providePageSides({
          isOn: ref(true),
          places: { list: shallowRef(names), detail: shallowRef(null) },
          used: { list: ref(0), detail: ref(0) }
        })
    },
    template: '<SentryMetricsPage />'
  })
  const page = mount(Page, { global: { plugins: [router] }, attachTo: document.body })
  await settle()
  return { page, router }
}
const settle = async () => {
  await flushPromises()
  await new Promise((resolve) => setTimeout(resolve, 40))
  await flushPromises()
}

// names: of the period; stored: of all time.
const stored = (names: SentryMetricName[], all = names) =>
  api.getMetricNames.mockImplementation(async (params: Record<string, string>) => ({
    data: params.window === 'all' ? all : names
  }))
const memoryStorage = () => {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, String(value)),
    removeItem: (key: string) => void items.delete(key),
    clear: () => items.clear()
  }
}

describe('Metrics page', () => {
  beforeEach(() => {
    // jsdom has no modal dialogs.
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open')
      this.dispatchEvent(new Event('close'))
    }
    vi.stubGlobal('localStorage', memoryStorage())
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => {},
      removeEventListener: () => {}
    }))
    setActivePinia(createPinia())
    for (const request of Object.values(api)) request.mockReset()
    stored([metricName(), metricName({ name: 'orders.open', type: 'gauge', services: ['payments'] })])
    api.getMetricCharts.mockImplementation(async (names: string[]) => ({
      metrics: names.map((name) =>
        name === 'orders.open'
          ? metricChart({ name, type: 'gauge', series: [{ label: '', other: false, avg: [2, null, 4, 4, 4] }] })
          : metricChart({ name })
      )
    }))
    api.getMetrics.mockResolvedValue({ data: [], meta: { total: 0 } })
    api.getTraces.mockResolvedValue({ data: [], meta: { total: 0 } })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('draws every metric by service', async () => {
    const { page } = await open()
    expect(page.findAll('[data-test="metric-group"]')).toHaveLength(2)
    expect(page.findAll('[data-test="metric-card"] .time-chart')).toHaveLength(2)
    page.unmount()
  })

  it('tells an empty project from a period without values', async () => {
    stored([])
    const { page } = await open()
    expect(page.find('[data-section="sentry-metrics"]').exists()).toBe(true)
    page.unmount()
  })

  it('says why the list could not be loaded and tries again', async () => {
    api.getMetricNames.mockRejectedValueOnce(new Error('offline'))
    const { page } = await open()
    expect(page.text()).toContain('Could not load metrics')
    await page.findAll('button').find((b) => b.text() === 'Try again')?.trigger('click')
    await settle()
    expect(page.findAll('[data-test="metric-card"]')).toHaveLength(2)
    page.unmount()
  })

  const panelOf = (page: { find: (s: string) => ReturnType<ReturnType<typeof mount>['find']> }) =>
    page.find('[data-test="metric-panel"]')

  it('opens a metric in a window, keeps it in the URL and gives the focus back', async () => {
    const { page, router } = await open()
    await page.find('.metric-card__name').trigger('click')
    await settle()
    expect(router.currentRoute.value.query.metric).toBe('checkout/checkout.requests')
    expect(panelOf(page).get('h2').text()).toBe('checkout.requests')
    expect(panelOf(page).element.contains(document.activeElement)).toBe(true)

    await panelOf(page).get('[aria-label="Close"]').trigger('click')
    await settle()
    expect(panelOf(page).exists()).toBe(false)
    expect(router.currentRoute.value.query.metric).toBeUndefined()
    expect(document.activeElement?.className).toContain('metric-card__name')
    page.unmount()
  })

  it('beside its names a metric opens in place of the wall, J K go by the names, Esc closes', async () => {
    Element.prototype.scrollIntoView = vi.fn()
    const names = document.body.appendChild(document.createElement('aside'))
    const { page, router } = await open({}, names)
    const press = async (key: string) => {
      const at = document.activeElement ?? document.body
      at.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      await settle()
    }
    const marked = () => names.querySelector('[aria-current]')?.getAttribute('title')
    names.querySelector<HTMLElement>('button[title="checkout.requests"]')!.click()
    await settle()
    expect(page.find('dialog').exists()).toBe(false)
    expect(panelOf(page).get('h2').text()).toBe('checkout.requests')
    expect(page.get('.metrics-page__main').isVisible()).toBe(false)
    expect(marked()).toBe('checkout.requests')

    await press('j')
    expect(router.currentRoute.value.query.metric).toBe('payments/orders.open')
    expect(marked()).toBe('orders.open')
    expect(document.activeElement?.getAttribute('title')).toBe('orders.open')
    await press('k')
    expect(marked()).toBe('checkout.requests')

    await press('Escape')
    expect(panelOf(page).exists()).toBe(false)
    expect(page.get('.metrics-page__main').isVisible()).toBe(true)
    page.unmount()
  })

  it('in place of the wall Esc closes the metric while nothing has the focus', async () => {
    const names = document.body.appendChild(document.createElement('aside'))
    const { page, router } = await open({ metric: 'checkout/checkout.requests' }, names)
    expect(panelOf(page).exists()).toBe(true)
    ;(document.activeElement as HTMLElement | null)?.blur()
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await settle()
    expect(panelOf(page).exists()).toBe(false)
    expect(router.currentRoute.value.query.metric).toBeUndefined()
    page.unmount()
  })

  it('Back closes the window, the focus goes to the card', async () => {
    const { page, router } = await open()
    await page.find('.metric-card__name').trigger('click')
    await settle()
    router.back()
    await settle()
    expect(panelOf(page).exists()).toBe(false)
    expect(document.activeElement?.className).toContain('metric-card__name')
    page.unmount()
  })

  it('a chart or traces that did not load are not «none»', async () => {
    api.getMetricCharts.mockRejectedValue(new Error('offline'))
    const failed = await open({ metric: 'checkout/checkout.requests' })
    expect(panelOf(failed.page).text()).toContain('its numbers are not known')
    expect(panelOf(failed.page).text()).not.toContain('No numbers in this period')
    failed.page.unmount()
  })

  it('the numbers of the chart are a table; a press on a time opens its traces', async () => {
    const { page } = await open({ metric: 'checkout/checkout.requests' })
    expect(page.findAll('[data-test="metric-number"]').length).toBeGreaterThan(0)
    await page.get('[data-test="metric-number"] button').trigger('click')
    await settle()
    const tab = page.get('[data-test="metric-part-traces"]')
    expect(tab.attributes('aria-selected')).toBe('true')
    // The pressed time is gone with its table.
    expect(document.activeElement).toBe(tab.element)
    expect(page.find('[data-test="metric-picked"]').exists()).toBe(true)
    expect(api.getTraces).toHaveBeenCalled()
    page.unmount()
  })

  it('keeps the panel through a change of the project and reads its values again', async () => {
    const { page } = await open({ metric: 'checkout/checkout.requests' })
    const panel = page.find('[data-test="metric-panel"]').element
    api.getMetrics.mockClear()
    useEventsStore().setActiveProjectKey('billing')
    await settle()
    expect(page.find('[data-test="metric-panel"]').element).toBe(panel)
    expect(api.getMetrics).toHaveBeenCalledTimes(1)
    page.unmount()
  })

  it('reads the values and traces of a picked step', async () => {
    const { page } = await open()
    const chart = page.find('.time-chart')
    await chart.trigger('keydown', { key: 'Home' })
    await chart.trigger('keydown', { key: 'Enter' })
    await settle()
    const range = { from: '1800000000', to: '1800000060', service: 'checkout' }
    expect(api.getMetrics.mock.calls[0][0]).toMatchObject({ ...range, name: 'checkout.requests' })
    expect(api.getTraces.mock.calls[0][0]).toMatchObject(range)
    page.unmount()
  })

  it('asks again for new values', async () => {
    const { page } = await open()
    const calls = () => api.getMetricNames.mock.calls.length
    const first = calls()
    live.notify()
    await settle()
    expect(calls()).toBe(first + 1)
    page.unmount()
  })

  it('narrows the wall by the URL and clears the filters', async () => {
    const { page, router } = await open({ type: 'gauge' })
    expect(page.findAll('[data-test="metric-card"]')).toHaveLength(1)
    await page.get('[data-test="filter-reset"]').trigger('click')
    await settle()
    expect(router.currentRoute.value.query.type).toBeUndefined()
    expect(page.findAll('[data-test="metric-card"]')).toHaveLength(2)
    page.unmount()
  })
})
