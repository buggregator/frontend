import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ALL_EVENT_TYPES } from '@/shared/constants'
import { useEventsStore } from '@/shared/stores'
import type { PageEventTypes } from '@/shared/types'
import EventStream from './event-stream.vue'
import { errorEvent, logEvent, mailEvent, streamEvents, streamTraces } from './stream-mocks'
import { useStreamPrefs } from './use-stream-prefs'

const router = { push: vi.fn(), replace: vi.fn() }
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
const getTraces = vi.fn()
vi.mock('@/entities/sentry', async (original) => ({
  ...(await original<object>()),
  useSentryRequests: () => ({ getTraces }),
  onSentryEvent: () => {}
}))

const press = (key: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key }))
const { follow, wide } = useStreamPrefs()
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
const heads = () => wrapper.findAll('[data-test="stream-head"]').map((h) => [...h.element.children].map((el) => el.textContent?.trim()).join(' '))
const rows = () => wrapper.findAll('.event-row').map((r) => r.get('.event-row__link').text())
const read = () => wrapper.get('.event-stream__scroll').trigger('focusin')
const bar = () => wrapper.find('[data-test="new-events-bar"]')

describe('EventStream', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
    setActivePinia(createPinia())
    getTraces.mockReset().mockResolvedValue({ data: streamTraces })
    follow.value = wide.value = false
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

  it('E goes to the next error nobody has opened, W widens the list', async () => {
    await open()
    press('e')
    expect(router.push.mock.lastCall?.[0].params.type).toBe('sentry')
    const [first] = router.push.mock.lastCall!
    press('e')
    expect(router.push.mock.lastCall![0]).not.toEqual(first)
    press('w')
    expect(wide.value).toBe(true)
  })

  it('marks the open event, also when it stands in a row of many', async () => {
    const events = streamEvents()
    await open(events, { openId: events.find((e) => e.type === 'monolog' && e.facets?.trace?.[0] === 'orders')!.uuid })
    expect(wrapper.findAll('.event-row--selected').map((r) => r.text())).toEqual([expect.stringContaining('12 logs')])
  })
})
