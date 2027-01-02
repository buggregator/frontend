import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useEventsStore } from '@/shared/stores'
import EventPage from './event-page.vue'

const getItem = vi.fn()

vi.mock('@/shared/lib/use-events', async (actual) => ({
  ...(await actual<object>()),
  useEvents: () => ({ events: { getItem } }),
}))

const stub = { template: '<div><slot /><slot name="header" /></div>' }

describe('EventPage: tab title', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
    getItem.mockReset()
  })

  // Audit 5.16: /sentry/event/:id has no :type, so the title was read before the
  // event loaded and stayed « > <id> | Buggregator».
  it('names the event type once the event has loaded', async () => {
    getItem.mockResolvedValue({ uuid: 'abc', type: 'sentry', payload: {} })
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/sentry/event/:id', component: EventPage }],
    })
    await router.push('/sentry/event/abc')
    await router.isReady()

    mount(EventPage, {
      global: {
        plugins: [router],
        stubs: { PageFrame: stub, EventControls: stub, EventPageMapper: stub },
      },
    })
    await flushPromises()

    expect(document.title).toBe('Errors > abc | Buggregator')
  })

  // #6604 review: a desktop notification opens another error while an error
  // page is open; the router reuses the page, so it must load the new one.
  it('loads the new event when only the id in the route changes', async () => {
    getItem.mockImplementation((id: string) => Promise.resolve({ uuid: id, type: 'sentry', payload: {} }))
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/sentry/event/:id', component: EventPage }],
    })
    await router.push('/sentry/event/abc')
    await router.isReady()

    mount(EventPage, {
      global: {
        plugins: [router],
        stubs: { PageFrame: stub, EventControls: stub, EventPageMapper: stub },
      },
    })
    await flushPromises()
    await router.push('/sentry/event/def')
    await flushPromises()

    expect(getItem).toHaveBeenLastCalledWith('def')
    expect(document.title).toBe('Errors > def | Buggregator')
  })

  // frontend#416: the server updates the open event in place (same uuid).
  it('loads the event again when the server updates it, keeping it on screen', async () => {
    getItem.mockResolvedValueOnce({ uuid: 'abc', type: 'sentry', payload: { n: 1 } })
    getItem.mockResolvedValueOnce({ uuid: 'abc', type: 'sentry', payload: { n: 2 } })
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/sentry/event/:id', component: EventPage }],
    })
    await router.push('/sentry/event/abc')
    await router.isReady()

    const wrapper = mount(EventPage, {
      global: {
        plugins: [router],
        stubs: { PageFrame: stub, EventControls: stub, EventPageMapper: { props: ['event'], template: '<pre class="ev">{{ JSON.stringify(event.payload) }}</pre>' } },
      },
    })
    await flushPromises()
    useEventsStore().addList([{ uuid: 'abc', type: 'sentry', project: 'default', timestamp: 2, payload: {} }])
    await vi.waitFor(() => expect(wrapper.get('.ev').text()).toBe('{"n":2}'))

    expect(getItem).toHaveBeenCalledTimes(2)
  })

  // #6607: an older id that fails late must not show its error over the new event.
  it('ignores a failure of an older id that answers late', async () => {
    let failOld: (e: Error) => void = () => {}
    getItem.mockImplementation((id: string) =>
      id === 'old'
        ? new Promise((_, reject) => (failOld = reject))
        : Promise.resolve({ uuid: id, type: 'sentry', payload: {} })
    )
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/sentry/event/:id', component: EventPage }],
    })
    await router.push('/sentry/event/old')
    await router.isReady()

    const wrapper = mount(EventPage, {
      global: {
        plugins: [router],
        stubs: { PageFrame: stub, EventControls: stub, EventPageMapper: stub },
      },
    })
    await router.push('/sentry/event/new')
    await flushPromises()
    failOld(new Error('boom'))
    await flushPromises()

    expect(wrapper.text()).not.toContain('Could not load the event')
  })

  // /mcp belongs to the server (#15232).
  it.each([
    ['/smtp/abc', '/smtp'],
    ['/mcp-servers/events/abc', '/mcp-servers/events'],
  ])('%s: a missing event leads back to %s', async (path, list) => {
    getItem.mockResolvedValue(null)
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/:type/:id', component: EventPage },
        { path: '/:type(mcp)-servers/events/:id', component: EventPage },
        { path: '/:rest(.*)*', component: stub },
      ],
    })
    await router.push(path)
    const w = mount(EventPage, {
      global: { plugins: [router], stubs: { PageFrame: stub, EventControls: stub, EventPageMapper: stub } },
    })
    await flushPromises()
    expect(w.findAll('a').map((a) => a.attributes('href'))).toContain(list)
  })

  // #6737 A: row 2 of the header holds the tabs of the event pages that have
  // them, once the event is there.
  it.each([
    ['sentry', true],
    ['smtp', true],
    ['http-dump', true],
    ['profiler', true],
    ['xdebug-trace', true],
    ['monolog', false],
    ['ray', false],
  ])('%s: header row 2 for tabs = %s', async (type, tabs) => {
    getItem.mockResolvedValue({ uuid: 'abc', type, payload: {} })
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/:type/:id', component: EventPage }],
    })
    await router.push(`/${type}/abc`)
    await router.isReady()

    const header = { props: { toolbar: Boolean }, template: '<div class="header-stub" :data-tabs="String(toolbar)"><slot /></div>' }
    const w = mount(EventPage, {
      global: {
        plugins: [router],
        stubs: { PageFrame: header, EventControls: stub, EventPageMapper: stub },
      },
    })
    expect(w.get('.header-stub').attributes('data-tabs')).toBe('false')
    await flushPromises()
    expect(w.get('.header-stub').attributes('data-tabs')).toBe(String(tabs))
  })
})
