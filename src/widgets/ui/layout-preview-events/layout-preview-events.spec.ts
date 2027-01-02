import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ALL_EVENT_TYPES } from '@/shared/constants'
import { reloadStickyEvents, UNFAVORITED_STICKY } from '@/shared/lib/sticky-events'
import { toastMessage } from '@/shared/lib/use-keyboard-nav'
import { DEFAULT_PERIOD, useEventsStore, useSettingsStore } from '@/shared/stores'
import LayoutPreviewEvents from './layout-preview-events.vue'

const items = ref<unknown[]>([])
const pinned = ref<string[]>([])
const older = ref(false)
const loadOlder = vi.fn()

vi.mock('@/shared/lib/use-events', () => ({
  useEvents: () => ({
    events: { items: computed(() => items.value), getAll: vi.fn() },
    lockedIds: { items: pinned, add: vi.fn((id: string) => { pinned.value.push(id); return Promise.resolve(true) }), remove: vi.fn((id: string) => { pinned.value = pinned.value.filter((p) => p !== id); return Promise.resolve(true) }) },
  }),
  useKindList: (type: () => string | undefined) => ({
    items: computed(() => items.value.filter((e) => [undefined, ALL_EVENT_TYPES, (e as { type: string }).type].includes(type() as never))),
    load: computed(() => ({ state: useEventsStore().listState, error: useEventsStore().listError })),
    hasOlder: older,
    loadOlder,
  }),
}))

vi.mock('../event-card-mapper', () => ({ EventCardMapper: { template: '<div class="card"/>' } }))

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/', name: 'home', component: { template: '<div/>' } }],
})

enableAutoUnmount(afterEach)

const event = (uuid: string) => ({ uuid, type: 'smtp', payload: {}, searchable_text: 'hello' })

const render = async (props: Record<string, unknown> = {}) => {
  const wrapper = mount(LayoutPreviewEvents, {
    props: { type: ALL_EVENT_TYPES, title: '', ...props } as never,
    global: { plugins: [router] },
  })
  // the search is debounced by 150 ms
  await new Promise((r) => setTimeout(r, 200))
  await flushPromises()
  return wrapper
}

describe('LayoutPreviewEvents: empty, loading and error views', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
    items.value = []
    pinned.value = []
  })

  // Review of #309: Favorites with pins and a search matching none of them
  // said "No favorites yet".
  it('says nothing matches on Favorites with pins and an empty search', async () => {
    items.value = [event('a')]
    pinned.value = ['a']
    useEventsStore().searchQuery = 'zzz'
    useEventsStore().setListState('ready')

    const wrapper = await render({ title: 'Favorites', favoritesOnly: true })

    expect(wrapper.text()).toContain('No events match “zzz”')
    expect(wrapper.text()).not.toContain('No favorites yet')
  })

  it('says how to add an event on empty Favorites', async () => {
    items.value = [event('a')]
    useEventsStore().setListState('ready')

    const wrapper = await render({ title: 'Favorites', favoritesOnly: true })

    expect(wrapper.text()).toContain('No favorites yet')
    expect(wrapper.text()).toContain('The star on an event keeps it here.')
  })

  it('an empty type says what will be here and opens its setup help', async () => {
    useEventsStore().setListState('ready')
    const wrapper = await render({ type: 'smtp' })
    // an async component: wait for it, a fixed sleep is flaky under load
    await vi.waitFor(() => expect(wrapper.find('[data-test="no-events-yet"]').exists()).toBe(true))
    expect(wrapper.text()).toContain('No mails yet')

    await wrapper.get('[data-test="no-events-yet"] button').trigger('click')
    await vi.waitFor(() => expect(document.querySelector('dialog[open]')?.textContent).toContain('SMTP'))
    wrapper.unmount()
  })

  it.each([undefined, 'smtp', 'sentry'])('nothing in a short period (%s): a way to all time, not «nothing yet»', async (type) => {
    const store = useEventsStore()
    store.setListState('ready')
    store.period = '24h'
    const wrapper = await render(type ? { type } : {})
    await wrapper.get('[data-test="empty-period"] button').trigger('click')
    expect(store.period).toBe(DEFAULT_PERIOD)
  })

  // Review of #353: a page filter that hides every event said «waiting for the
  // first event» with the setup guide.
  it('a page filter that hides every event: says so, no setup guide, a way to clear it', async () => {
    items.value = [{ ...event('a'), type: 'sentry', payload: { level: 'error' } }]
    useEventsStore().setListState('ready')
    const wrapper = await render({
      type: 'sentry',
      filter: () => false,
      filterEmpty: { title: 'No fatal exceptions', action: 'Show all levels' },
    })

    expect(wrapper.find('[data-test="no-events-yet"]').exists()).toBe(false)
    const panel = wrapper.get('[data-test="feed-filter-empty"]')
    expect(panel.text()).toContain('No fatal exceptions')
    await panel.get('button').trigger('click')
    expect(wrapper.emitted('clear-filter')).toHaveLength(1)
  })

  it('a live event of another type does not end the first load', async () => {
    const store = useEventsStore()
    store.setListState('loading')
    store.events = [event('live')] as never

    const wrapper = await render({ type: 'ray' })

    expect(wrapper.find('[aria-label="Loading events"]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('No Ray events yet')
  })

  it('shows a skeleton, not the welcome, while the first load runs', async () => {
    useEventsStore().setListState('loading')

    const wrapper = await render()

    expect(wrapper.find('[aria-label="Loading events"]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('waiting for events')
  })

  it('shows the load error instead of the welcome', async () => {
    useEventsStore().setListState('error', 'The server answered 500.')

    const wrapper = await render()

    expect(wrapper.get('[role="alert"]').text()).toContain('The server answered 500.')
    expect(wrapper.text()).not.toContain('waiting for events')
  })

  // Live events keep arriving after a failed load; they stay visible.
  it('keeps the cards under the error when events are loaded', async () => {
    items.value = [event('a'), event('b')]
    useEventsStore().setListState('error', 'The server answered 500.')

    const wrapper = await render()

    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    expect(wrapper.findAll('.card')).toHaveLength(2)
  })

  // Audit 2.3: the feed renders the cards near the screen, not all of them.
  it('renders a first page of a long feed and tells assistive tech the full size', async () => {
    items.value = Array.from({ length: 200 }, (_, i) => event(`e${i}`))
    useEventsStore().setListState('ready')

    const wrapper = await render()

    const cards = wrapper.findAll('.card')
    expect(cards.length).toBeLessThan(50)
    expect(cards[0].attributes('aria-posinset')).toBe('1')
    expect(cards[0].attributes('aria-setsize')).toBe('200')
    expect(wrapper.get('[role="feed"]').attributes('aria-label')).toContain('200 items')
  })

  it('announces new events in a live region, not the first list load', async () => {
    items.value = [event('a'), event('b')]
    useEventsStore().setListState('ready')
    const wrapper = await render()
    const note = () => wrapper.get('[aria-live="polite"]').text()
    expect(note()).toBe('')
    expect(wrapper.get('[role="feed"]').attributes('aria-live')).toBeUndefined()

    items.value = [event('c'), event('d'), ...items.value]
    await flushPromises()

    expect(note()).toBe('2 new events')
  })
})

describe('LayoutPreviewEvents: tab title', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
    items.value = []
    pinned.value = []
  })

  // Audit 5.16: the Sentry timeline mode wrote «Events: N» over the page title
  // and left it there after switching back to the grouped view.
  it('names the page, follows the count and gives the title back on unmount', async () => {
    document.title = 'Sentry Exceptions | Buggregator'
    items.value = [event('a')]
    useEventsStore().setListState('ready')

    const wrapper = await render({ title: 'Sentry Exceptions' })
    expect(document.title).toBe('Sentry Exceptions: 1 | Buggregator')

    items.value = [event('a'), event('b')]
    await flushPromises()
    expect(document.title).toBe('Sentry Exceptions: 2 | Buggregator')

    wrapper.unmount()
    expect(document.title).toBe('Sentry Exceptions | Buggregator')
  })
})

// frontend#415
describe('LayoutPreviewEvents: sticky events', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
    localStorage.clear()
    items.value = ['a', 'b', 'c', 'd'].map(event)
    pinned.value = []
    useEventsStore().setListState('ready')
  })

  const stickyIds = (wrapper: Awaited<ReturnType<typeof render>>) =>
    wrapper.get('[data-test="sticky-events"]').findAll('.card').map((c) => c.attributes('id'))
  const feedIds = (wrapper: Awaited<ReturnType<typeof render>>) =>
    wrapper.get('[role="feed"]').findAll('.card').map((c) => c.attributes('id'))

  it('shows sticky events above the feed, in the order made sticky, not repeated below', async () => {
    localStorage.setItem('sticky_events', JSON.stringify(['c', 'a', 'gone']))
    reloadStickyEvents()

    const wrapper = await render()

    expect(stickyIds(wrapper)).toEqual(['c', 'a'])
    expect(feedIds(wrapper)).toEqual(['b', 'd'])
    expect(wrapper.get('[data-test="sticky-events"]').attributes('aria-label')).toBe('Kept on top, 2 of 3')
  })

  it('has no block without sticky events', async () => {
    reloadStickyEvents()
    const wrapper = await render()
    expect(wrapper.find('[data-test="sticky-events"]').exists()).toBe(false)
  })

  it('keeps sticky events in sight when a search hides them', async () => {
    localStorage.setItem('sticky_events', JSON.stringify(['a']))
    reloadStickyEvents()
    useEventsStore().searchQuery = 'zzz'

    const wrapper = await render()

    expect(stickyIds(wrapper)).toEqual(['a'])
  })

  it('says there are no other events instead of the setup guide', async () => {
    items.value = [event('a')]
    localStorage.setItem('sticky_events', JSON.stringify(['a']))
    reloadStickyEvents()

    const wrapper = await render()

    expect(wrapper.find('[data-test="sticky-only"]').text()).toContain('No other events yet')
  })

  it('t keeps the selected event on top and pins it', async () => {
    reloadStickyEvents()
    useSettingsStore().isSingleKeyShortcutsEnabled = true
    const wrapper = await render({ title: '' })

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'j' }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 't' }))
    await flushPromises()

    expect(stickyIds(wrapper)).toEqual(['a'])
    expect(pinned.value).toEqual(['a'])
  })

  // Review of #417: unpinning a sticky event keeps it on top, and Clear removes it.
  it('l on a sticky event says it stays on top but Clear will remove it', async () => {
    pinned.value = ['a']
    localStorage.setItem('sticky_events', JSON.stringify(['a']))
    reloadStickyEvents()
    useSettingsStore().isSingleKeyShortcutsEnabled = true
    await render({ title: '' })

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'j' }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'l' }))
    await flushPromises()

    expect(pinned.value).toEqual([])
    expect(toastMessage.value).toBe(UNFAVORITED_STICKY)
  })
})

describe('the days between the cards', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    localStorage.clear()
    reloadStickyEvents()
    setActivePinia(createPinia())
    useEventsStore().setListState('ready')
    pinned.value = []
  })
  const ago = (uuid: string, days: number) => ({ ...event(uuid), timestamp: Date.now() / 1000 - days * 86_400 })
  const list = (wrapper: Awaited<ReturnType<typeof render>>) =>
    wrapper.findAll('.card, [data-test="day-line"]').map((el) => (el.classes('card') ? el.attributes('id') : el.text().split(',')[0]))

  it('a line stands where the day changes, none over the cards of today', async () => {
    items.value = [ago('a', 0), ago('b', 0), ago('c', 1), ago('d', 1)]
    const wrapper = await render()
    expect(list(wrapper)).toEqual(['a', 'b', 'Yesterday', 'c', 'd'])
    // The place among the events, not among what the list draws.
    expect(wrapper.findAll('.card').map((c) => c.attributes('aria-posinset'))).toEqual(['1', '2', '3', '4'])
  })

  it('events kept on top stand outside the days', async () => {
    localStorage.setItem('sticky_events', JSON.stringify(['old']))
    reloadStickyEvents()
    items.value = [ago('a', 0), ago('old', 1)]
    expect(list(await render())).toEqual(['old', 'a'])
  })
})
