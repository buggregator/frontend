import { enableAutoUnmount, flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { LayoutPreviewEvents } from '@/widgets/ui'
import { reloadSentryFilters, useSentryFilters } from '@/entities/sentry'
import { setShell } from '@/shared/lib/shell'
import { useEventsStore } from '@/shared/stores'
import { EventTypes } from '@/shared/types'
import SentryExceptionsPage from './sentry-exceptions-page.vue'

// SentryNoExceptions is async: wait for its chunk, then for the render.
const settle = async () => {
  await vi.dynamicImportSettled()
  await flushPromises()
}

const sentryCounts = ref({ exceptions: 0, traces: 0, logs: 0, metrics: 0 })
const countsLoaded = ref(true)
const groupedItems = ref<unknown[]>([])
const groupsTotal = ref(0)
const fetchList = vi.fn()
const filters: { level: string | null; sort?: string } = { level: null }

vi.mock('@/entities/sentry/lib', async () => ({
  ...(await vi.importActual<object>('@/entities/sentry/lib/use-sentry-filters')),
  ...(await vi.importActual<object>('@/entities/sentry/lib/use-sentry-shown')),
  useSentryExceptions: () => ({
    grouped: ref(false),
    groupedItems,
    hasLoaded: ref(true),
    error: ref(''),
    isInitialLoading: ref(false),
    total: groupsTotal,
    page: ref(1),
    filters,
    fetchList,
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

// A page left behind would follow the filters of the next test.
enableAutoUnmount(afterEach)

describe('SentryExceptionsPage', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    setActivePinia(createPinia())
    setShell({ component: { template: '<div/>' }, feed: LayoutPreviewEvents })
    reloadSentryFilters()
    sentryCounts.value = { exceptions: 0, traces: 0, logs: 0, metrics: 0 }
    countsLoaded.value = true
    groupedItems.value = []
    groupsTotal.value = 0
  })
  afterEach(() => {
    setShell(null)
    vi.unstubAllGlobals()
  })

  // Audit 5.16: the timeline feed wrote «Events: N» over the page title.
  it('names its timeline feed «Errors»', () => {
    const wrapper = mount(SentryExceptionsPage, {
      global: { stubs: { LayoutPreviewEvents: true } },
    })
    expect(wrapper.findComponent(LayoutPreviewEvents).props('title')).toBe('Errors')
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

  it('the groups stand as the server gives them: by the newest error, or by how many there are', async () => {
    const f = useSentryFilters()
    f.exceptionsView = 'grouped'
    const group = (fingerprint: string, count: number, day: number) => ({ fingerprint, count, last_seen: `2026-12-${day}T10:00:00Z` })
    groupedItems.value = [group('today', 2, 25), group('often', 9, 23), group('once', 1, 24)]
    fetchList.mockClear()
    const wrapper = mount(SentryExceptionsPage, {
      global: { stubs: { SentryExceptionGroupCard: { props: ['group'], template: '<i class="group">{{ group.fingerprint }}</i>' }, NoEventsYet: true, RouterLink: RouterLinkStub } }
    })
    await settle()
    const order = () => wrapper.findAll('.group').map((g) => g.text())
    expect(order()).toEqual(['today', 'often', 'once'])
    expect(filters.sort).toBe('last_seen')
    expect(fetchList).toHaveBeenCalledTimes(1)
    f.exceptionsSort = 'count'
    await settle()
    expect(filters.sort).toBe('count')
    expect(fetchList).toHaveBeenCalledTimes(2)
  })

  it('cleared: the groups go at once and are asked for again when «Undo» is over', async () => {
    useSentryFilters().exceptionsView = 'grouped'
    groupedItems.value = [{ fingerprint: 'a' }]
    const wrapper = mount(SentryExceptionsPage, {
      global: { stubs: { SentryExceptionGroupCard: { template: '<i class="group" />' }, NoEventsYet: true, RouterLink: RouterLinkStub } }
    })
    await settle()
    expect(wrapper.findAll('.group')).toHaveLength(1)

    const store = useEventsStore()
    const clear = store.beginClear(EventTypes.Sentry)
    await settle()
    expect(wrapper.findAll('.group')).toHaveLength(0)
    expect(wrapper.get('[data-test="grouped-cleared"]').text()).toContain('once «Undo» is over')

    fetchList.mockClear()
    store.undoClear(clear)
    await settle()
    expect(fetchList).toHaveBeenCalledTimes(1)
    expect(wrapper.findAll('.group')).toHaveLength(1)
    groupedItems.value = []
  })

  it('one error deleted: its group of one goes at once, the others stay', async () => {
    useSentryFilters().exceptionsView = 'grouped'
    groupedItems.value = [
      { fingerprint: 'a', count: 1, sample_event_id: 'e1' },
      { fingerprint: 'b', count: 5, sample_event_id: 'e2' }
    ]
    const wrapper = mount(SentryExceptionsPage, {
      global: { stubs: { SentryExceptionGroupCard: { template: '<i class="group" />' }, NoEventsYet: true, RouterLink: RouterLinkStub } }
    })
    const store = useEventsStore()
    const pending = store.beginDelete(['e1'])
    store.beginDelete(['e2'])
    await settle()
    expect(wrapper.findAll('.group')).toHaveLength(1)
    expect(wrapper.find('[data-test="grouped-cleared"]').exists()).toBe(false)

    groupedItems.value = [groupedItems.value[0]]
    await settle()
    expect(wrapper.get('[data-test="grouped-cleared"]').text()).toContain('Error deleted')
    groupedItems.value = [...groupedItems.value, { fingerprint: 'b', count: 5, sample_event_id: 'e2' }]

    fetchList.mockClear()
    store.undoClear(pending)
    await settle()
    expect(fetchList).toHaveBeenCalledTimes(1)
    expect(wrapper.findAll('.group')).toHaveLength(2)
  })

  it('a clear of another project leaves the groups of this one', async () => {
    useSentryFilters().exceptionsView = 'grouped'
    groupedItems.value = [{ fingerprint: 'a' }]
    const store = useEventsStore()
    store.beginClear(EventTypes.Sentry).project = 'warehouse'
    const wrapper = mount(SentryExceptionsPage, {
      global: { stubs: { SentryExceptionGroupCard: { template: '<i class="group" />' }, NoEventsYet: true, RouterLink: RouterLinkStub } }
    })
    for (const project of ['storefront', '*']) {
      store.selectProject(project)
      await settle()
      expect(wrapper.findAll('.group')).toHaveLength(1)
    }
    store.selectProject('warehouse')
    await settle()
    expect(wrapper.findAll('.group')).toHaveLength(0)
    groupedItems.value = []
  })

  it('says how many its timeline has, and nothing of the groups', async () => {
    const wrapper = mount(SentryExceptionsPage, {
      global: { stubs: { LayoutPreviewEvents: true, NoEventsYet: true, RouterLink: RouterLinkStub } }
    })
    wrapper.findComponent(LayoutPreviewEvents).vm.$emit('count', 3, 23)
    await settle()
    useSentryFilters().exceptionsView = 'grouped'
    await settle()
    expect(wrapper.emitted('count')?.slice(1)).toEqual([[{ shown: 3, total: 23 }], [null]])
  })

  it.each([[2, '2 groups'], [250, '2 of 250 groups']])('of %i groups the server gave two: «%s»', async (all, text) => {
    groupedItems.value = ['a', 'b'].map((id) => ({ fingerprint: id, sample_event_id: id, count: 2, last_seen: '2026-12-25T10:00:00Z' }))
    groupsTotal.value = all
    useSentryFilters().exceptionsView = 'grouped'
    const wrapper = mount(SentryExceptionsPage, {
      global: { stubs: { SentryExceptionGroupCard: true, RouterLink: RouterLinkStub } }
    })
    await settle()
    expect(wrapper.get('.sentry-exceptions-page__footer').text()).toMatch(new RegExp(`^${text}\\.`))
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
