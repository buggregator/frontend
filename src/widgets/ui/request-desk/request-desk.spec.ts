import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { eventKind } from '@/shared/constants'
import { useEventsStore } from '@/shared/stores'
import { RouteName, type ServerEvent } from '@/shared/types'
import { keepRequest } from './last-request'
import RequestDesk from './request-desk.vue'
import { answer, detail, ITEMS, span } from './request-mocks'

const event = (uuid: string, type: string) =>
  ({ uuid, type, payload: {}, timestamp: 1_780_000_000, project: 'default' }) as unknown as ServerEvent<unknown>
const EVENTS: Record<string, ServerEvent<unknown>> = {
  err: event('err', 'sentry'), mail: event('mail', 'smtp'), sms: event('sms', 'sms')
}

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }))
const related = vi.fn()
const trace = vi.fn()

const open = async (path: string) => {
  const isMissing = ref(false)
  const Page = defineComponent({
    setup: () => () => {
      const { id: own, traceId } = router.currentRoute.value.params
      const id = String(own ?? '')
      return h(RequestDesk, { eventId: id, traceId: traceId as string | undefined, event: EVENTS[id] ?? null, isMissing: isMissing.value, list: '/', title: 'Event', kind: EVENTS[id] ? eventKind(EVENTS[id].type) : 'Event' }, () => h('i', { class: 'state' }))
    }
  })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<p />' } },
      { path: '/sentry/event/:id', name: RouteName.SentryExceptionDetail, component: Page },
      { path: '/sentry/traces/:traceId', name: RouteName.SentryTraceDetail, component: Page },
      { path: '/logs', name: RouteName.Logs, component: Page },
      { path: '/:type/:id', name: RouteName.EventPage, component: Page }
    ]
  })
  await router.push(path)
  const w = mount(RouterView, {
    attachTo: document.body,
    global: {
      plugins: [router],
      stubs: {
        EventPageMapper: { props: ['event', 'extra'], template: '<div class="ev">{{ event.uuid }} {{ (extra ?? []).map((s) => s.label).join() }}</div>' },
        RequestTimeline: { template: '<div class="timeline" />' },
        TraceViews: { props: ['view'], template: '<i class="views">{{ view }}</i>' }, TraceRelatedLogs: true, EventControls: { props: ['linkOnly'], template: '<b class="controls">{{ linkOnly }}</b>' }
      }
    }
  })
  await flushPromises()
  await flushPromises()
  const tabs = () => [...document.querySelectorAll('[role=tab]')].map((t) => t.textContent!.replace(/, failed|\s+/g, ' ').trim())
  const current = () => document.querySelector('[role=tab][aria-selected=true]')?.textContent?.trim().split(' ')[0]
  const key = async (name: string) => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))
    await flushPromises()
  }
  return { w, router, tabs, current, key, isMissing }
}

describe('RequestDesk', () => {
  beforeEach(() => {
    keepRequest({ answer: null, detail: null })
    setActivePinia(createPinia())
    related.mockReset().mockImplementation(() => json(answer(ITEMS)))
    trace.mockReset().mockImplementation(() => json(detail([span('INSERT', 'db', 20, 5)])))
    vi.stubGlobal('fetch', vi.fn((url: string) => (String(url).includes('/api/related') ? related(url) : trace(url))))
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('names the request, and the event of the address opens its section', async () => {
    const { w, tabs, current } = await open('/sentry/event/err')
    expect(w.get('h1').text()).toBe('POST /checkout')
    expect(w.text()).toContain('internal error')
    expect(tabs()).toEqual(['Overview', 'Error 1', 'Trace 2', 'Logs 1', 'Queries 1', 'Mail 1'])
    expect(current()).toBe('Error')
    expect(w.get('.ev').text()).toBe('err Before the error')
  })

  it('] goes on: to the address of an event, or to a section of the same one', async () => {
    const { w, router, current, key } = await open('/sentry/event/err')
    await key(']')
    expect(router.currentRoute.value.fullPath).toBe('/sentry/event/err?section=trace')
    expect(w.get('.controls').text()).toBe('true')
    for (const _ of [1, 2, 3]) await key(']')
    expect([router.currentRoute.value.fullPath, current()]).toEqual(['/smtp/mail', 'Mail'])
    // It is the last one.
    await key(']')
    expect(current()).toBe('Mail')
    await key('[')
    expect(current()).toBe('Queries')
    // The same request: it was asked for once.
    expect(related).toHaveBeenCalledTimes(1)
  })

  it('the sections are one step of the history', async () => {
    const { router, key } = await open('/')
    await router.push('/sentry/event/err')
    await flushPromises()
    await key(']')
    await key('[')
    router.back()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/'))
  })

  // #12641: Traces opened another page of the same request.
  describe('by the address of a trace', () => {
    it('is the same desk, at Overview; its sections lead to the events and back to it', async () => {
      const { w, router, tabs, current, key } = await open('/sentry/traces/t1')
      expect(related.mock.calls[0][0]).toContain('trace_id=t1')
      expect(w.get('h1').text()).toBe('POST /checkout')
      expect(tabs()).toEqual(['Overview', 'Error 1', 'Trace 2', 'Logs 1', 'Queries 1', 'Mail 1'])
      expect(current()).toBe('Overview')
      await key(']')
      expect([router.currentRoute.value.fullPath, current()]).toEqual(['/sentry/event/err', 'Error'])
      await key('[')
      expect([router.currentRoute.value.fullPath, current()]).toEqual(['/sentry/event/err?section=overview', 'Overview'])
    })

    it.each([['flame', 'Trace', 'flame'], ['graph', 'Trace', 'graph'], ['errors', 'Error', ''], ['request', 'Overview', '']])(
      'a link to its view %s opens %s', async (view, section, drawn) => {
        const { w, current } = await open(`/sentry/traces/t1?view=${view}`)
        expect(current()).toBe(section)
        expect(w.find('.views').exists() ? w.get('.views').text() : '').toBe(drawn)
      }
    )

    it('a link to its only error shows it', async () => {
      const { w } = await open('/sentry/traces/t1?view=errors')
      expect(w.get('.request-desk').text()).not.toBe('')
      expect(w.find('.request-desk a[href="/sentry/event/err"]').exists()).toBe(true)
    })

    it('the view picked in Trace stands in the address', async () => {
      const { w, router } = await open('/sentry/traces/t1?section=trace')
      expect(w.get('.views').text()).toBe('waterfall')
      await w.findAll('button').find((b) => b.text().includes('Services'))!.trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.query).toEqual({ section: 'trace', view: 'graph' })
      expect(w.get('.views').text()).toBe('graph')
    })

    it('a trace that is not stored says so; one that does not load can be asked again', async () => {
      related.mockImplementation(() => json(answer([])))
      trace.mockImplementation(() => json({}, 404))
      const gone = await open('/sentry/traces/t1')
      expect(gone.w.text()).toContain('Trace not found')
      expect(gone.w.find('.controls').exists()).toBe(false)
      gone.w.unmount()
      trace.mockImplementation(() => json({ message: 'locked' }, 500))
      const { w } = await open('/sentry/traces/t1')
      expect(w.text()).toContain('Could not load the trace')
      trace.mockImplementation(() => json(detail()))
      await w.findAll('button').find((b) => b.text().includes('Try again'))!.trigger('click')
      await vi.waitFor(() => expect(w.get('h1').text()).toBe('POST /checkout'))
    })

    it('says that the events did not load, the trace stays; they come with «Try again»', async () => {
      related.mockImplementation(() => json({ message: 'locked' }, 500))
      const { w, tabs } = await open('/sentry/traces/t1')
      expect(tabs()).toEqual(['Overview', 'Trace 2', 'Queries 1'])
      const said = w.get('[data-test="desk-events-error"]')
      related.mockImplementation(() => json(answer(ITEMS)))
      await said.get('button').trigger('click')
      await vi.waitFor(() => expect(tabs()).toContain('Error 1'))
      expect(w.find('[data-test="desk-events-error"]').exists()).toBe(false)
    })

    it('a trace that was not found is there once its first event comes', async () => {
      related.mockImplementation(() => json(answer([], { trace_ids: [] })))
      trace.mockImplementation(() => json({}, 404))
      const { w, tabs } = await open('/sentry/traces/t1')
      expect(w.text()).toContain('Trace not found')
      related.mockImplementation(() => json(answer(ITEMS.slice(4))))
      useEventsStore().addList([{ ...event('mail', 'smtp'), facets: { trace: ['t1'] } } as never])
      await vi.waitFor(() => expect(tabs()).toEqual(['Overview', 'Mail 1']), 3000)
    })

    it('another trace takes its place', async () => {
      const { w, router } = await open('/sentry/traces/t1')
      related.mockImplementation(() => json(answer([], { trace_ids: ['t2'] })))
      trace.mockImplementation(() => json({ ...detail(), trace_id: 't2', transaction: { ...detail().transaction, transaction_name: 'GET /cart' } }))
      await router.push('/sentry/traces/t2')
      await flushPromises()
      await flushPromises()
      expect(w.get('h1').text()).toBe('GET /cart')
    })
  })

  it('an event without a request stands alone, with a guess beside it', async () => {
    const near = { ...ITEMS[4], id: 'near', matched_by: 'time' as const }
    related.mockImplementation(() => json(answer([{ ...ITEMS[3], id: 'sms', type: 'sms' }], { trace_ids: [], nearby: [near] })))
    const { w, tabs } = await open('/sms/sms')
    expect(tabs()).toEqual([])
    expect(w.get('h1').text()).toBe('SMS')
    expect(w.get('.ev').text()).toBe('sms Around the same time')
    expect(trace).not.toHaveBeenCalled()
  })

  it.each([
    ['404', () => json({ message: 'not found' }, 404)],
    ['the page of the app', () => Promise.resolve(new Response('<!doctype html>'))]
  ])('a server that answers %s: the page of the event', async (_, reply) => {
    related.mockImplementation(reply)
    const { w, tabs } = await open('/sentry/event/err')
    expect(tabs()).toEqual([])
    expect(w.get('.ev').text()).toBe('err')
  })

  it('is running while its last event is fresh and no trace is stored; a new event joins it', async () => {
    const now = new Date().toISOString()
    const two = ITEMS.slice(3).map((i) => ({ ...i, time: now }))
    related.mockImplementation(() => json(answer(two)))
    const { w, tabs } = await open('/sentry/event/err')
    expect(w.text()).toContain('running')
    expect(tabs()).toEqual(['Overview', 'Error 1', 'Mail 1'])
    related.mockImplementation(() => json(answer([...two, { ...two[1], id: 'mail2' }])))
    useEventsStore().addList([{ ...event('mail2', 'smtp'), facets: { trace: ['t1'] } } as never])
    await vi.waitFor(() => expect(tabs()).toEqual(['Overview', 'Error 1', 'Mail 2']), 3000)
  })

  it.each([[false, true], [true, false], [undefined, false]])('a stored part of the trace, its root there: %s, running: %s', async (has_root, running) => {
    const now = new Date().toISOString()
    related.mockImplementation(() => json(answer(ITEMS.map((i) => ({ ...i, time: now })))))
    trace.mockImplementation(() => json({ ...detail(), has_root }))
    const { w } = await open('/sentry/event/err')
    expect(w.get('h1').text()).toBe('POST /checkout')
    expect(w.text().includes('running')).toBe(running)
  })

  it('a part of the trace stored later does not make it run longer: the list ends by its events too', async () => {
    const [old, now] = [40_000, 0].map((ago) => new Date(Date.now() - ago).toISOString())
    related.mockImplementation(() => json(answer(ITEMS.map((i) => ({ ...i, time: i.type ? old : now })))))
    trace.mockImplementation(() => json({ ...detail(), has_root: false }))
    const { w } = await open('/sentry/event/err')
    expect(w.text()).not.toContain('running')
  })

  it('a trace that does not load is said, the events stay', async () => {
    trace.mockImplementation(() => json({ message: 'locked' }, 500))
    const { w, tabs } = await open('/sentry/event/err')
    expect(w.text()).toContain('Could not load the trace')
    expect(tabs()).toEqual(['Overview', 'Error 1', 'Logs 1', 'Mail 1'])
  })

  it('an event that is gone: what the page says, nothing to delete', async () => {
    related.mockImplementation(() => json({}, 404))
    const { w, isMissing } = await open('/smtp/gone')
    isMissing.value = true
    await flushPromises()
    expect(w.find('.state').exists()).toBe(true)
    expect(w.find('.controls').exists()).toBe(false)
  })
})
