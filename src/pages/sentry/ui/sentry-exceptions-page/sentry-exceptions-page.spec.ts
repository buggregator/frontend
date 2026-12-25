import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { LayoutPreviewEvents } from '@/widgets/ui'
import { reloadSentryFilters, useSentryFilters } from '@/entities/sentry'
import { useEventsStore } from '@/shared/stores'
import SentryExceptionsPage from './sentry-exceptions-page.vue'

// SentryNoExceptions is async: wait for its chunk, then for the render.
const settle = async () => {
  await vi.dynamicImportSettled()
  await flushPromises()
}

const sentryCounts = ref({ exceptions: 0, traces: 0, logs: 0, metrics: 0 })
const countsLoaded = ref(true)

vi.mock('@/entities/sentry/lib', async () => ({
  ...(await vi.importActual<object>('@/entities/sentry/lib/use-sentry-filters')),
  ...(await vi.importActual<object>('@/entities/sentry/lib/use-sentry-shown')),
  useSentryExceptions: () => ({
    grouped: ref(false),
    groupedItems: ref([]),
    hasLoaded: ref(true),
    error: ref(''),
    isInitialLoading: ref(false),
    total: ref(0),
    page: ref(1),
    filters: { level: null },
    fetchList: vi.fn(),
  }),
  onSentryEvent: vi.fn(),
  useOpenedErrors: () => ({ isOpened: () => false }),
  useSentryCounts: () => ({ counts: sentryCounts, loaded: countsLoaded }),
}))

const memoryStorage = () => {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, String(value)),
    removeItem: (key: string) => void items.delete(key),
    clear: () => items.clear(),
  }
}

describe('SentryExceptionsPage', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    setActivePinia(createPinia())
    reloadSentryFilters()
    sentryCounts.value = { exceptions: 0, traces: 0, logs: 0, metrics: 0 }
    countsLoaded.value = true
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  // Audit 5.16: the timeline feed wrote «Events: N» over the page title.
  it('names its timeline feed «Sentry Exceptions»', () => {
    const wrapper = mount(SentryExceptionsPage, {
      global: { stubs: { LayoutPreviewEvents: true } },
    })
    expect(wrapper.findComponent(LayoutPreviewEvents).props('title')).toBe('Sentry Exceptions')
  })

  // #5980: the level is set in the header; the timeline matches it in the browser.
  it('passes the header’s level to the timeline feed', async () => {
    const wrapper = mount(SentryExceptionsPage, {
      global: { stubs: { LayoutPreviewEvents: true } },
    })
    const feed = () => wrapper.findComponent(LayoutPreviewEvents)
    expect(feed().props('filter')).toBeUndefined()

    useSentryFilters().exceptionsLevel = 'error'
    await wrapper.vm.$nextTick()
    const filter = feed().props('filter') as (e: { payload: unknown }) => boolean

    expect(filter({ payload: { level: 'error' } })).toBe(true)
    expect(filter({ payload: { level: 'warning' } })).toBe(false)

    // «Show all levels» in the feed's empty state clears the header's level.
    feed().vm.$emit('clear-filter')
    expect(useSentryFilters().exceptionsLevel).toBe('')
  })

  // Review of #353: Group by type with a level that matches nothing said
  // «Waiting for exceptions… send your DSN».
  it('Group by type, a level with no matches: says so and offers all levels, no setup guide', async () => {
    const f = useSentryFilters()
    f.exceptionsView = 'grouped'
    f.exceptionsLevel = 'fatal'
    const wrapper = mount(SentryExceptionsPage, {
      global: { stubs: { LayoutPreviewEvents: true, SetupGuide: { template: '<div class="guide-stub" />' } } },
    })
    const panel = wrapper.get('[data-test="grouped-level-empty"]')

    expect(panel.text()).toContain('No fatal exceptions')
    expect(wrapper.find('.guide-stub').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Waiting for exceptions')

    await panel.get('button').trigger('click')
    expect(f.exceptionsLevel).toBe('')
    expect(wrapper.find('[data-test="grouped-level-empty"]').exists()).toBe(false)
  })

  // #9237: traces or logs arrived but no exception: say so, link there.
  describe('no exceptions, other telemetry arrived', () => {
    const groupedPage = () => {
      useSentryFilters().exceptionsView = 'grouped'
      return mount(SentryExceptionsPage, {
        global: {
          stubs: {
            LayoutPreviewEvents: true,
            NoEventsYet: { template: '<div class="guide-stub" />' },
            RouterLink: RouterLinkStub
          }
        }
      })
    }

    it('Group by type: traces and logs instead of the setup guide', async () => {
      sentryCounts.value = { exceptions: 0, traces: 4, logs: 12, metrics: 0 }
      const wrapper = groupedPage()
      await settle()

      expect(wrapper.get('[data-test="sentry-no-exceptions"]').text()).toContain('4 traces, 12 logs arrived.')
      expect(wrapper.find('.guide-stub').exists()).toBe(false)
    })

    it('Group by type: nothing arrived at all keeps the setup guide', async () => {
      const wrapper = groupedPage()
      await settle()

      expect(wrapper.find('.guide-stub').exists()).toBe(true)
      expect(wrapper.find('[data-test="sentry-no-exceptions"]').exists()).toBe(false)
    })

    // Older errors may be there: «No errors yet» would be false.
    it('Group by type, a period without errors: says so and offers all time', async () => {
      const store = useEventsStore()
      store.period = '24h'
      const wrapper = groupedPage()
      await settle()

      expect(wrapper.find('.guide-stub').exists()).toBe(false)
      await wrapper.get('[data-test="grouped-period-empty"] button').trigger('click')
      expect(store.period).toBe('all')
    })

    // Review of #431: the setup guide flashed before the counts came.
    it('Group by type: neither the guide nor the panel until the counts come', async () => {
      countsLoaded.value = false
      const wrapper = groupedPage()
      await settle()

      expect(wrapper.find('[data-test="sentry-counts-wait"]').exists()).toBe(true)
      expect(wrapper.find('.guide-stub').exists()).toBe(false)
      expect(wrapper.find('[data-test="sentry-no-exceptions"]').exists()).toBe(false)
    })

    it('timeline: gives the feed its own empty state only when something arrived', async () => {
      const mountTimeline = () =>
        mount(SentryExceptionsPage, {
          global: { stubs: { LayoutPreviewEvents: { template: '<div><slot name="empty" /></div>' }, RouterLink: RouterLinkStub } }
        })

      const none = mountTimeline()
      await settle()
      expect(none.find('[data-test="sentry-no-exceptions"]').exists()).toBe(false)

      sentryCounts.value = { exceptions: 0, traces: 1, logs: 0, metrics: 0 }
      const some = mountTimeline()
      await settle()
      expect(some.find('[data-test="sentry-no-exceptions"]').exists()).toBe(true)
    })
  })
})
