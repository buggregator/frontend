import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, h, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ALL_EVENT_TYPES } from '@/shared/constants'
import { ALL_PROJECTS, useEventsStore } from '@/shared/stores'
import { EventTypes } from '@/shared/types'
import PageHeader from './page-header.vue'

const removeAll = vi.fn()
const removeByType = vi.fn()
const pinnedIds = ref<string[]>([])

vi.mock('@/shared/lib/use-events', () => ({
  useEvents: () => ({
    events: {
      items: computed(() => [
        { uuid: 'a', type: 'smtp' },
        { uuid: 'b', type: 'smtp' },
        { uuid: 'c', type: 'sentry' },
      ]),
      removeAll,
      removeByType,
    },
    lockedIds: { items: pinnedIds },
    cachedEvents: {
      idsByType: ref({}),
      stopUpdatesByType: vi.fn(),
      runUpdatesByType: vi.fn(),
    },
  }),
}))

vi.mock('../feed-filter-bar', () => ({
  FeedFilterBar: { name: 'FeedFilterBar', render: () => h('div', { 'data-test': 'feed-filter-bar' }) },
}))

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/', name: 'home', component: { template: '<div/>' } }],
})

const clickClear = (type: string) =>
  mount(PageHeader, {
    props: { type, title: 'SMTP' } as never,
    global: { plugins: [router] },
  })
    .get('button[aria-label^="Clear"]')
    .trigger('click')

describe('PageHeader: Clear', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
    useEventsStore().setActiveProjectKey('shop')
    removeAll.mockClear()
    removeByType.mockClear()
    pinnedIds.value = []
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('does not delete anything when the person cancels', async () => {
    const confirm = vi.fn(() => false)
    vi.stubGlobal('confirm', confirm)

    await clickClear(ALL_EVENT_TYPES)

    expect(confirm).toHaveBeenCalledOnce()
    expect(removeAll).not.toHaveBeenCalled()
  })

  // No count: the browser holds at most 500 events, the server may hold more.
  it('clears all events of the project after confirmation', async () => {
    const confirm = vi.fn(() => true)
    vi.stubGlobal('confirm', confirm)

    await clickClear(ALL_EVENT_TYPES)

    expect(confirm).toHaveBeenCalledWith('Delete all events in this project? This cannot be undone.')
    expect(removeAll).toHaveBeenCalledOnce()
  })

  it('clears one type after confirmation, naming the type', async () => {
    const confirm = vi.fn(() => true)
    vi.stubGlobal('confirm', confirm)

    await clickClear(EventTypes.Smtp)

    expect(confirm).toHaveBeenCalledWith('Delete all SMTP events in this project? This cannot be undone.')
    expect(removeByType).toHaveBeenCalledWith('smtp')
  })

  it('says so when Clear reaches every project', async () => {
    useEventsStore().setActiveProjectKey(ALL_PROJECTS)
    const confirm = vi.fn(() => false)
    vi.stubGlobal('confirm', confirm)

    await clickClear(ALL_EVENT_TYPES)

    expect(confirm).toHaveBeenCalledWith('Delete all events in every project? This cannot be undone.')
    sessionStorage.clear()
  })

  it('says that events in favorites stay', async () => {
    pinnedIds.value = ['a']
    const confirm = vi.fn(() => true)
    vi.stubGlobal('confirm', confirm)

    await clickClear(ALL_EVENT_TYPES)

    expect(confirm).toHaveBeenCalledWith(
      'Delete all events in this project? This cannot be undone. Events in favorites stay.',
    )
    expect(removeAll).toHaveBeenCalledOnce()
  })
})

describe('PageHeader: two rows (#6737 A)', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('row 1: title, search and actions; row 2: the feed filters and the period, once', async () => {
    const w = mount(PageHeader, { props: { type: EventTypes.Monolog, title: 'Monolog' } as never, global: { plugins: [router] } })
    await flushPromises()

    const row1 = w.get('.app-header__row')
    expect(row1.text()).toContain('Monolog')
    expect(row1.find('button[aria-label="Clear all events"]').exists()).toBe(true)
    expect(row1.find('[data-test="period-select"]').exists()).toBe(false)

    const row2 = w.get('[data-test="app-header-toolbar"]')
    expect(row2.find('[data-test="feed-filter-bar"]').exists()).toBe(true)
    expect(row2.findAll('[data-test="period-select"]')).toHaveLength(1)
    expect(w.findAll('[data-test="period-select"]')).toHaveLength(1)
  })
})

// The feed pages have the filter bar under the header (#11825).
describe('PageHeader: a page with the filter bar', () => {
  it('has the title and Clear, no search, pause, period or second row', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
    const w = mount(PageHeader, {
      props: { type: EventTypes.Monolog, title: 'Monolog', hasBar: true } as never,
      global: { plugins: [router] }
    })
    await flushPromises()
    expect(w.text()).toContain('Monolog')
    expect(w.find('button[aria-label="Clear all events"]').exists()).toBe(true)
    expect(w.find('.search-field, .pause-btn, [data-test="period-select"]').exists()).toBe(false)
    expect(w.find('[data-test="feed-filter-bar"]').exists()).toBe(false)
    vi.unstubAllGlobals()
  })
})

// #531: a section puts its own tabs in row 1 and a filter before the feed filters.
describe('PageHeader: section slots', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows the tabs and the toolbar lead the page gives', () => {
    const wrapper = mount(PageHeader, {
      props: { type: EventTypes.Smtp, title: 'SMTP' } as never,
      slots: {
        tabs: () => h('nav', { 'data-test': 'section-tabs' }),
        'toolbar-lead': () => h('div', { 'data-test': 'toolbar-lead' })
      },
      global: { plugins: [router] }
    })
    expect(wrapper.find('[data-test="section-tabs"]').exists()).toBe(true)
    const toolbar = wrapper.get('[data-test="app-header-toolbar"]')
    expect(toolbar.element.firstElementChild?.getAttribute('data-test')).toBe('toolbar-lead')
  })
})
