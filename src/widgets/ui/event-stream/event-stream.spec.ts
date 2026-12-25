import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, nextTick, ref, shallowRef } from 'vue'
import { useOpenedErrors } from '@/entities/sentry'
import { ALL_EVENT_TYPES } from '@/shared/constants'
import { providePane, type Pane, type PaneList } from '@/shared/lib/shell'
import { applyKindLoad, startKindLoad } from '@/shared/lib/use-events/kind-load'
import { useEventsStore } from '@/shared/stores'
import type { PageEventTypes } from '@/shared/types'
import EventStream from './event-stream.vue'
import { errorEvent, logEvent, mailEvent, streamEvents, streamTraces } from './stream-mocks'
import { useStreamPrefs } from './use-stream-prefs'

const router = { push: vi.fn(), replace: vi.fn(), beforeEach: () => () => {}, afterEach: () => () => {}, onError: () => () => {} }
vi.mock('vue-router', async (original) => ({
  ...(await original<object>()),
  useRouter: () => router,
  useRoute: () => ({ query: {}, params: {} })
}))
vi.mock('@/shared/lib/feed-filters', async (original) => ({ ...(await original<object>()), useFeedFiltersRoute: () => {} }))
const removeList = vi.fn(async () => true)
vi.mock('@/shared/lib/use-events', async (original) => {
  const real = await original<typeof import('@/shared/lib/use-events')>()
  return { ...real, useEvents: () => ({ ...real.useEvents(), events: { ...real.useEvents().events, removeList } }) }
})
const getTracesByIds = vi.fn()
vi.mock('@/entities/sentry', async (original) => ({
  ...(await original<object>()),
  useSentryRequests: () => ({ getTracesByIds }),
  onSentryEvent: () => {}
}))

const press = (key: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key }))
const { follow } = useStreamPrefs()
let wrapper: ReturnType<typeof mount>
const open = async (events = streamEvents(), props = {}) => {
  const store = useEventsStore()
  store.initializeEvents(events)
  store.setListState('ready')
  wrapper = mount(EventStream, {
    props: { type: ALL_EVENT_TYPES as PageEventTypes, ...props },
    attachTo: document.body,
    global: { stubs: { RouterLink: RouterLinkStub } }
  })
  await flushPromises()
  return store
}
// In the left pane of a shell; the right one shows `openId`.
const openInPane = async (events = streamEvents(), first?: string) => {
  const openId = ref(first)
  const isBeside = ref(true)
  const isWhole = ref(false)
  const list = shallowRef<PaneList>()
  const pane: Pane = {
    name: 'list', list, openId: computed(() => openId.value), isBeside: computed(() => isBeside.value), isWhole: computed(() => isWhole.value),
    width: ref(400), isPicked: computed(() => true),
    isAddressed: computed(() => false), ownsKey: (e) => !['j', 'k', 'Enter'].includes(e.key)
  }
  const store = useEventsStore()
  store.initializeEvents(events)
  store.setListState('ready')
  wrapper = mount(
    defineComponent(() => {
      providePane(pane)
      return () => h(EventStream, { type: ALL_EVENT_TYPES as PageEventTypes })
    }),
    { attachTo: document.body, global: { stubs: { RouterLink: RouterLinkStub } } }
  )
  await flushPromises()
  return { store, openId, isBeside, isWhole, list }
}
const selected = () => wrapper.findAll('.event-row--selected').map((r) => r.text())
const heads = () => wrapper.findAll('[data-test="stream-head"]').map((h) => [...h.element.children].map((el) => el.textContent?.trim()).join(' '))
const rows = () => wrapper.findAll('.event-row').map((r) => r.get('.event-row__link').text())
const read = () => wrapper.get('.event-stream__scroll').trigger('focusin')
const bar = () => wrapper.find('[data-test="new-events-bar"]')

describe('EventStream', () => {
  beforeEach(() => {
    localStorage.clear()
    Element.prototype.scrollIntoView = vi.fn()
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
    setActivePinia(createPinia())
    getTracesByIds.mockReset().mockResolvedValue({ data: streamTraces })
    follow.value = false
  })
  afterEach(() => {
    wrapper.unmount()
    vi.clearAllMocks()
  })

  it('shows requests with their heads, the newest first, and events without one as rows', async () => {
    await open()
    expect(heads()[0]).toMatch(/^Request running .*\d\d:\d\d$/)
    expect(heads()[1]).toMatch(/^JOB SendShippingMails ok 4.2 s/)
    expect(heads()[2]).toMatch(/^POST \/api\/checkout internal error 5.1 s/)
    // A trace nobody stored, with one event: no head of its own.
    expect(heads()).toHaveLength(4)
    expect(rows()).toContain('Log: Payment provider is unreachable')
  })

  it('a request that sent 247 events takes five rows', async () => {
    await open()
    const group = wrapper.findAllComponents({ name: 'StreamGroup' }).find((g) => g.text().includes('SendShippingMails'))!
    expect(group.findAll('.event-row').map((r) => r.text().replace(/\s+/g, ' '))).toEqual([
      expect.stringContaining('StockWarning'),
      expect.stringMatching(/\$order->lines.*214/),
      expect.stringContaining('18 mails'),
      expect.stringContaining('12 logs'),
      expect.stringContaining('/stock')
    ])
  })

  it('a line says the day where it changes', async () => {
    const dayOf = (days: number) => mailEvent(600 - days * 86_400, undefined, `Mail of ${days}`)
    await open([dayOf(0), dayOf(1), dayOf(1), dayOf(7)])
    const lines = wrapper.findAll('[data-test="day-line"]').map((d) => d.text())
    expect(lines).toEqual([expect.stringMatching(/^Yesterday, /), expect.stringMatching(/^\w+day, \d+ \w+/)])
    // Over the first row of its day, inside what the list measures.
    expect(wrapper.get('[data-test="day-line"]').element.parentElement!.textContent).toContain('Mail of 1')
  })

  it.each([1, 2])('%s event(s) and a stored part of their trace: runs, then the clock stops', async (n) => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    try {
      const at = Date.now() / 1000
      const events = Array.from({ length: n }, () => ({ ...errorEvent(0, 'part', 'E', 'boom'), timestamp: at }))
      getTracesByIds.mockResolvedValue({ data: [{ ...streamTraces[0], trace_id: 'part', has_root: false }] })
      await open(events)
      expect(heads()[0]).toContain('running')
      const ticking = vi.getTimerCount()
      await vi.advanceTimersByTimeAsync(10_000)
      expect(heads()[0]).toMatch(/running .*10 s/)
      await vi.advanceTimersByTimeAsync(25_000)
      expect(heads()[0]).not.toContain('running')
      expect(vi.getTimerCount()).toBe(ticking - 1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('the page stays open past midnight: the day is said without a new event', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    try {
      await open([{ ...mailEvent(0, undefined, 'Mail'), timestamp: Date.now() / 1000 }])
      expect(wrapper.findAll('[data-test="day-line"]')).toHaveLength(0)
      vi.setSystemTime(Date.now() + 86_400_000)
      await vi.advanceTimersByTimeAsync(60_000)
      expect(wrapper.get('[data-test="day-line"]').text()).toMatch(/^Yesterday, /)
    } finally {
      vi.useRealTimers()
    }
  })

  it('a new event right after midnight: the rows of yesterday say so before the clock ticks', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    try {
      vi.setSystemTime(new Date(2026, 11, 25, 23, 59, 50))
      const store = await open([{ ...mailEvent(0, undefined, 'Old'), timestamp: Date.now() / 1000 }])
      vi.setSystemTime(new Date(2026, 11, 26, 0, 0, 2))
      store.addList([{ ...mailEvent(1, undefined, 'New'), timestamp: Date.now() / 1000 }])
      await flushPromises()
      expect(wrapper.findAll('[data-test="day-line"]').map((l) => l.text())).toEqual(['Yesterday, 25 December'])
    } finally {
      vi.useRealTimers()
    }
  })

  // Below the specs that count timers: a scroll to a row goes on for some frames,
  // which jsdom draws by an interval.
  // #12641: Overview marked the first event of the request.
  it('the head of a group is marked while all of its request is open; J goes to its first row, K above it', async () => {
    const events = ['t1', 't2'].flatMap((id, i) => [mailEvent(90 - i * 40, id, `Late ${id}`), mailEvent(80 - i * 40, id, `Early ${id}`)])
    const { openId, isWhole, list } = await openInPane(events, events[3].uuid)
    const marked = () => wrapper.findAll('.stream-group__head--open').length
    expect([selected().length, marked()]).toEqual([1, 0])
    isWhole.value = true
    await nextTick()
    expect([selected().length, marked()]).toEqual([0, 1])
    expect(wrapper.get('[aria-current=true]').classes()).toContain('stream-group__name')
    press('x')
    expect(removeList).not.toHaveBeenCalled()

    const goes = (by: 1 | -1) => {
      router.push.mockClear()
      list.value!.step!(by)
      return router.push.mock.calls[0]?.[0].params.id
    }
    expect(goes(1)).toBe(events[3].uuid)
    openId.value = events[1].uuid
    await nextTick()
    openId.value = events[3].uuid
    await nextTick()
    expect(goes(-1)).toBe(events[0].uuid)
  })

  const twoRequests = () => ['t1', 't2'].flatMap((id, i) => [mailEvent(90 - i * 40, id, `Late ${id}`), mailEvent(80 - i * 40, id, `Early ${id}`)])
  const goesTo = (events: { uuid: string }[], list: { value?: PaneList }, by: 1 | -1) => {
    router.push.mockClear()
    list.value!.step!(by)
    return events.findIndex(({ uuid }) => uuid === router.push.mock.calls[0]?.[0].params.id)
  }

  // #12650: the focus stayed on the head, and Enter opened Overview again.
  it('J from the head takes the focus to the first row', async () => {
    const events = twoRequests()
    const { isWhole, list } = await openInPane(events, events[3].uuid)
    isWhole.value = true
    await nextTick()
    wrapper.findAll<HTMLElement>('.stream-group__name')[1].element.focus()
    expect(goesTo(events, list, 1)).toBe(3)
    await flushPromises()
    expect(document.activeElement?.id).toBe(`l:${events[3].uuid}`)
  })

  it('a part this list does not have, opened from Overview: J goes on from the request', async () => {
    const events = twoRequests()
    const { openId, isWhole, list } = await openInPane(events, events[3].uuid)
    isWhole.value = true
    await nextTick()
    isWhole.value = false
    openId.value = 'not-in-this-list'
    await nextTick()
    expect(goesTo(events, list, 1)).toBe(2)
  })

  it('K on the head of the topmost request stays on it', async () => {
    const events = twoRequests()
    const { isWhole, list } = await openInPane(events, events[1].uuid)
    isWhole.value = true
    await nextTick()
    expect(goesTo(events, list, -1)).toBe(-1)
  })

  it('an event brought back by «Undo» while the list is read has its row, and is not new', async () => {
    const events = [mailEvent(90, undefined, 'One'), mailEvent(80, undefined, 'Two')]
    const { store, openId } = await openInPane(events, events[1].uuid)
    const gone = store.beginDelete([events[0].uuid])
    await nextTick()
    await read()
    store.undoClear(gone)
    openId.value = events[0].uuid
    await nextTick()
    expect(bar().exists()).toBe(false)
    expect(selected()).toEqual([expect.stringContaining('One')])
    expect(wrapper.find('.event-row--fresh').exists()).toBe(false)
  })

  it('another list starts a request at the first of its own events', async () => {
    const events = [mailEvent(90, 't1', 'Late'), mailEvent(30, 't1', 'Early')]
    const store = await open(events)
    const time = () => wrapper.get('[data-test="stream-head"] time').attributes('title')
    const all = time()
    store.initializeEvents([events[0], mailEvent(95, 't1', 'Later')])
    await nextTick()
    // An event was deleted: it stays where it stood.
    expect(time()).toBe(all)
    store.listFor = 'shop||'
    await nextTick()
    expect(time()).not.toBe(all)
  })

  it('on the page of one type there are no groups, a row names its request', async () => {
    await open(streamEvents(), { type: 'smtp' })
    expect(heads()).toEqual([])
    expect(wrapper.text()).toContain('POST /api/checkout')
  })

  it('a new event shows at once; while the list is read it waits in the bar', async () => {
    const store = await open()
    store.addList([mailEvent(700, undefined, 'First')])
    await flushPromises()
    expect(rows()[0]).toContain('First')

    await read()
    store.addList([mailEvent(701, undefined, 'Second'), errorEvent(702, undefined, 'Boom', '')])
    await flushPromises()
    expect(rows()[0]).toContain('First')
    expect(bar().text()).toContain('2 new events')

    press('n')
    await flushPromises()
    expect(rows().slice(0, 2)).toEqual([expect.stringContaining('Boom'), expect.stringContaining('Second')])
    expect(bar().exists()).toBe(false)
  })

  it('a pause says how many came, and lets them in when asked', async () => {
    const store = await open()
    store.pause()
    store.addList([mailEvent(700, undefined, 'Late')])
    await flushPromises()
    expect(wrapper.get('[data-test="stream-paused"]').text()).toContain('1 new')
    await wrapper.get('[data-test="stream-paused"] button').trigger('click')
    await flushPromises()
    expect(rows()[0]).toContain('Late')
  })

  it('«Follow the newest» opens each new request, not each event of it', async () => {
    const store = await open()
    follow.value = true
    await read()
    const late = mailEvent(700, 'new', 'Late')
    store.addList([late])
    await flushPromises()
    expect(router.replace).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ params: { type: 'smtp', id: late.uuid } }))
    store.addList([logEvent(701, 'new', 'And more')])
    await flushPromises()
    expect(router.replace).toHaveBeenCalledOnce()
  })

  it('J and K go along the rows, Enter opens one, X deletes all it stands for', async () => {
    const [a, b, c] = [mailEvent(1, undefined, 'Old'), logEvent(2, 't', 'x'), logEvent(3, 't', 'y')]
    await open([c, b, a])
    press('j')
    press('Enter')
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ params: { type: 'monolog', id: c.uuid } }))
    press('x')
    expect(removeList).toHaveBeenCalledWith([b.uuid, c.uuid])
  })

  it('E goes to the next error nobody has opened', async () => {
    await open()
    press('e')
    expect(router.push.mock.lastCall?.[0].name).toBe('sentry-exception-detail')
    const [first] = router.push.mock.lastCall!
    press('e')
    expect(router.push.mock.lastCall![0]).not.toEqual(first)
  })

  it('marks the open event, also when it stands in a row of many', async () => {
    const events = streamEvents()
    const log = events.find((e) => e.type === 'monolog' && e.facets?.trace?.[0] === 'orders')!
    const { openId } = await openInPane(events, log.uuid)
    expect(selected()).toEqual([expect.stringContaining('12 logs')])
    openId.value = events[events.length - 1].uuid
    await nextTick()
    expect(selected()).toHaveLength(1)
    expect(selected()[0]).not.toContain('12 logs')
  })

  it('offers the shell every event, the target of the first row first', async () => {
    const [a, b, c] = [mailEvent(1, undefined, 'Old'), logEvent(2, 't', 'x'), logEvent(3, 't', 'y')]
    const { list, store } = await openInPane([c, b, a])
    expect(list.value?.offers.map(({ id }) => id)).toEqual([c.uuid, b.uuid, a.uuid])
    expect(list.value).toMatchObject({ isLoading: false, canBeWide: true })
    store.setListState('loading')
    await nextTick()
    expect(list.value?.isLoading).toBe(true)
    wrapper.unmount()
    expect(list.value).toBeUndefined()
  })

  it('a step opens the next row; in a wide list it only marks it', async () => {
    const [a, b, c] = [1, 2, 3].map((at) => mailEvent(at, undefined, `Mail ${at}`))
    const { list, openId, isBeside } = await openInPane([c, b, a], c.uuid)
    list.value!.step!(1)
    expect(router.push).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ params: { type: 'smtp', id: b.uuid } }))

    openId.value = undefined
    isBeside.value = false
    await nextTick()
    list.value!.step!(1)
    expect(router.push).toHaveBeenCalledOnce()
    expect(list.value!.marked!()).toMatchObject({ params: { id: a.uuid } })
  })

  it('another part of the request is open, not in this list: X deletes nothing, J goes on from the row', async () => {
    const [a, b, c] = [1, 2, 3].map((at) => mailEvent(at, undefined, `Mail ${at}`))
    const { list, openId } = await openInPane([c, b, a], b.uuid)
    openId.value = 'its-dump'
    await nextTick()
    press('x')
    expect(removeList).not.toHaveBeenCalled()
    list.value!.step!(1)
    expect(router.push).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ params: { type: 'smtp', id: a.uuid } }))
  })

  it('a wide list does not leave itself for what comes', async () => {
    const { store, isBeside } = await openInPane([mailEvent(1, undefined, 'Old')])
    follow.value = true
    isBeside.value = false
    store.addList([mailEvent(2, undefined, 'New')])
    await flushPromises()
    expect(rows()[0]).toContain('New')
    expect(router.replace).not.toHaveBeenCalled()
  })

  const focusedRow = () => wrapper.findAll('.stream-group__row--focused').map((r) => r.get('.event-row__link').text()).join()
  const five = () => [mailEvent(5, undefined, 'M5'), mailEvent(4, undefined, 'M4'), errorEvent(3, undefined, 'Boom', 'x'), mailEvent(2, undefined, 'M2'), mailEvent(1, undefined, 'M1')]

  it('after E the keys go on from the error', async () => {
    await open(five())
    press('e')
    press('j')
    await flushPromises()
    expect(focusedRow()).toContain('M2')
  })

  it('«Follow the newest», turned on while events wait, opens the next request', async () => {
    const store = await open()
    await read()
    store.addList([mailEvent(700, undefined, 'Waits')])
    await flushPromises()
    follow.value = true
    await flushPromises()
    router.replace.mockClear()
    const late = mailEvent(701, 'n1', 'New request')
    store.addList([late])
    // Not at once after the one before: under a burst only the last page opens.
    expect(router.replace).not.toHaveBeenCalled()
    await vi.waitFor(() =>
      expect(router.replace).toHaveBeenLastCalledWith(expect.objectContaining({ params: { type: 'smtp', id: late.uuid } }))
    )
  })

  it('an event updated in place stays where it stands', async () => {
    const list = [mailEvent(5, undefined, 'M5'), mailEvent(4, undefined, 'M4'), mailEvent(3, undefined, 'Step 1')]
    const store = await open(list)
    await read()
    store.addList([{ ...list[2], timestamp: list[0].timestamp + 60, replace_key: 'k', payload: { ...(list[2].payload as object), subject: 'Step 2' } }])
    await flushPromises()
    expect(rows()[2]).toContain('Step 2')
  })

  it('another filter of the page is no news and opens nothing', async () => {
    const list = [errorEvent(3, undefined, 'New', 'x'), errorEvent(2, undefined, 'Old', 'x')]
    await open(list, { type: 'sentry', filter: (e: { uuid: string }) => e.uuid === list[1].uuid })
    follow.value = true
    await wrapper.setProps({ filter: undefined } as never)
    await flushPromises()
    expect(router.replace).not.toHaveBeenCalled()
    expect(wrapper.findAll('.event-row--fresh')).toHaveLength(0)
  })

  it('E gets to every one of equal errors, or takes the row for seen', async () => {
    await open([3, 2, 1].map((at) => errorEvent(at, 'tr', 'Same', 'x')))
    press('e')
    const first = router.push.mock.lastCall![0].params.id
    useOpenedErrors().markOpened(first)
    await flushPromises()
    router.push.mockClear()
    press('e')
    expect(router.push.mock.lastCall?.[0].params.id).not.toBe(first)
  })

  it('older ones of a kind join the list while it is read, they are no news', async () => {
    const store = await open(streamEvents(), { type: 'smtp' })
    const before = rows().length
    await read()
    Object.assign(store, { listLoads: 1, listFor: store.listQuestion() })
    store.kind!.isWhole = false
    const old = { ...store.events.find((e) => e.type === 'smtp'), uuid: 'old-mail', timestamp: 5 }
    const load = startKindLoad(store, true)!
    applyKindLoad(store, load.seq, { events: [old as never], limit: load.limit })
    await flushPromises()
    expect(bar().exists()).toBe(false)
    expect(rows()).toHaveLength(before + 1)
  })

  it('a pause leaves what waits outside the list, and counts it', async () => {
    const store = await open(five())
    await read()
    store.addList([mailEvent(700, undefined, 'Waits')])
    await flushPromises()
    store.pause()
    store.addList([mailEvent(701, undefined, 'Late')])
    await flushPromises()
    expect(rows()[0]).toContain('M5')
    expect(wrapper.get('[data-test="stream-paused"]').text()).toContain('2 new')
  })
})
