import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref, shallowRef } from 'vue'
import { providePane } from '@/shared/lib/shell'
import type { EventId, ServerEvent } from '@/shared/types'
import { useSentry } from '../../lib'
import { useOpenedErrors } from '../../lib/use-opened-errors'
import { mockTraceDetail, sentryGoMessageMock, sentryLaravelMock } from '../../mocks'
import type { Sentry } from '../../types'
import SentryPage from './sentry-page.vue'

const { normalizeSentryEvent } = useSentry()

describe('SentryPage: tabs (#6737 A)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"data":[]}'))))
  })

  it('the shared Tabs as a tablist with counts; the panel shows the selected section', async () => {
    const w = mount(SentryPage, {
      props: { event: normalizeSentryEvent(sentryLaravelMock as unknown as ServerEvent<Sentry>) },
      global: { stubs: { SentryEventFeedback: true, SentryException: true, SentryPageBreadcrumbs: true, SentryPageRequest: true } },
      attachTo: document.body,
    })
    const list = w.get('[role="tablist"]')
    expect(list.attributes('aria-label')).toBe('Event sections')
    const names = w.findAll('[role="tab"]').map((t) => t.text())
    expect(names[0]).toMatch(/^Exception \d+$/)
    expect(w.findAll('[role="tab"]')[0].attributes('aria-selected')).toBe('true')
    expect(w.find('.tabs-component').exists()).toBe(false)

    const request = w.findAll('[role="tab"]').find((t) => t.text() === 'Request')!
    expect(w.get('sentry-page-request-stub').isVisible()).toBe(false)
    await request.trigger('click')
    expect(w.get('sentry-page-request-stub').isVisible()).toBe(true)
    // The other panels stay mounted, hidden: their state survives a switch.
    expect(w.get('[data-section="exceptions"]').isVisible()).toBe(false)
    expect(w.get('[role="tabpanel"]').attributes('aria-labelledby')).toBe(request.attributes('id'))
    w.unmount()
  })
})

describe('SentryPage beside a list (#12593)', () => {
  it('an error nobody picked is not opened yet', async () => {
    setActivePinia(createPinia())
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"data":[]}'))))
    const event = { ...normalizeSentryEvent(sentryLaravelMock as unknown as ServerEvent<Sentry>), id: 'nobody-picked' as EventId }
    const isPicked = ref(false)
    const w = mount(
      defineComponent({
        setup() {
          providePane({
            name: 'detail', width: ref(900), openId: computed(() => event.id),
            isAddressed: computed(() => false), isPicked: computed(() => isPicked.value), isBeside: computed(() => true),
            list: shallowRef(), ownsKey: () => true
          })
          return () => h(SentryPage, { event })
        }
      }),
      { global: { stubs: { SentryEventFeedback: true, SentryException: true, SentryPageBreadcrumbs: true, SentryPageRequest: true } } }
    )
    const { isOpened } = useOpenedErrors()
    expect(isOpened(event.id)).toBe(false)
    isPicked.value = true
    await flushPromises()
    expect(isOpened(event.id)).toBe(true)
    w.unmount()
  })
})

// sentry-go sends threads and breadcrumbs as bare lists, not {values: [...]}:
// `threads.values` was Array.prototype.values, «function is not iterable»,
// and the page stayed blank. The trace probe answers 404: no stored transaction.
describe('SentryPage: a sentry-go message event (#7098)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"error":"not found"}', { status: 404 }))))
  })

  it('renders the message, its stacktrace and breadcrumbs', async () => {
    const w = mount(SentryPage, {
      props: { event: normalizeSentryEvent(sentryGoMessageMock as unknown as ServerEvent<Sentry>) },
      global: { stubs: { SentryEventFeedback: true, SentryPageRequest: true } },
      attachTo: document.body,
    })
    await flushPromises()
    expect(w.get('h2').text()).toBe('Payment gateway slow')
    const names = w.findAll('[role="tab"]').map((t) => t.text())
    expect(names).toContain('Breadcrumbs 1')
    // The frame's file: sentry-go sends only abs_path.
    expect(w.text()).toContain('/app/main.go')
    // The breadcrumb time: an RFC 3339 string, not Unix seconds.
    expect(w.text()).not.toContain('Invalid date')
    w.unmount()
  })
})

// The trace stands beside the tabs, whichever is open (#9237).
describe('SentryPage: trace beside the tabs', () => {
  const withTrace = () => {
    const event = structuredClone(sentryLaravelMock) as unknown as ServerEvent<Sentry>
    event.payload.contexts = { ...(event.payload.contexts ?? {}), trace: { trace_id: mockTraceDetail.trace_id } }
    return normalizeSentryEvent(event)
  }
  const mountPage = () =>
    mount(SentryPage, {
      props: { event: withTrace() },
      global: { stubs: { SentryEventFeedback: true, SentryException: true, RouterLink: RouterLinkStub } }
    })

  // The feedback block is an async component: load it up front, so it does
  // not resolve after the test environment is gone.
  beforeAll(async () => {
    await import('../sentry-feedback/sentry-event-feedback.vue')
  })

  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('links to the trace with its spans and duration once the server has it', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(JSON.stringify(mockTraceDetail)))))
    const w = mountPage()
    await flushPromises()

    const link = w.get('[data-test="sentry-trace-link"]')
    expect(link.text()).toBe('Open, 5 spans')
    expect(w.get('[data-test="sentry-trace-total"]').text()).toBe('234 ms')
    expect(link.findComponent(RouterLinkStub).props('to')).toEqual({
      name: 'sentry-trace-detail',
      params: { traceId: mockTraceDetail.trace_id }
    })
  })

  it('no link while the server has no spans of the trace (404)', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"error":"not found"}', { status: 404 }))))
    const w = mountPage()
    await flushPromises()

    expect(w.find('[data-test="sentry-trace-link"]').exists()).toBe(false)
  })
})

// A chained exception: the Sentry protocol lists the cause first, the thrown
// exception last. The header and the chain start with the thrown one (#9406).
describe('SentryPage: a chained exception (#9406)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"error":"not found"}', { status: 404 }))))
  })

  it('titles the event by the thrown exception; «Caused by» goes below it', async () => {
    const event = structuredClone(sentryLaravelMock) as unknown as ServerEvent<Sentry>
    event.payload.exception = {
      values: [
        { type: 'RuntimeException', value: 'y', mechanism: { type: 'chained', handled: true }, stacktrace: { frames: [] } },
        { type: 'PaymentDeclinedException', value: 'x', mechanism: { type: 'generic', handled: false }, stacktrace: { frames: [] } }
      ]
    } as Sentry['exception']
    const w = mount(SentryPage, {
      props: { event: normalizeSentryEvent(event) },
      global: {
        stubs: {
          SentryEventFeedback: true,
          SentryException: { props: ['exception'], template: '<div class="exc-stub">{{ exception.type }}</div>' },
          SentryPageBreadcrumbs: true,
          SentryPageRequest: true,
        },
      },
    })
    await flushPromises()

    expect(w.get('h2').text()).toBe('PaymentDeclinedException')
    expect(w.findAll('.exc-stub').map((c) => c.text())).toEqual(['PaymentDeclinedException', 'RuntimeException'])
    expect(w.findAll('.exceptions__cause').map((c) => c.text())).toEqual(['caused by'])
    w.unmount()
  })
})

describe('SentryPage: a message without a stack', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"error":"not found"}', { status: 404 }))))
  })

  it('is titled by its text, and says why there is no exception', async () => {
    const event = structuredClone(sentryLaravelMock) as unknown as ServerEvent<Sentry>
    Object.assign(event.payload, { exception: null, threads: undefined, message: 'Payment gateway slow', level: 'warning' })
    const w = mount(SentryPage, {
      props: { event: normalizeSentryEvent(event) },
      global: { stubs: { SentryEventFeedback: true, RouterLink: true } }
    })
    await flushPromises()
    expect(w.get('h2').text()).toBe('Payment gateway slow')
    expect(w.text()).toContain('a message at level warning')
    expect(w.get('[data-test="sentry-no-exception"]').isVisible()).toBe(true)
    expect(w.findAll('[role="tab"]')[0].text()).toBe('Exception')
    w.unmount()
  })
})

// What the SDK sends of the request and of who made it (#12369).
describe('SentryPage: the request body and the user (#12369)', () => {
  it('shows both', async () => {
    setActivePinia(createPinia())
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"error":"not found"}', { status: 404 }))))
    const event = structuredClone(sentryLaravelMock) as unknown as ServerEvent<Sentry>
    event.payload.request = { method: 'POST', url: 'http://shop.test/checkout', data: { card: 'visa-4242' } }
    event.payload.user = { id: '42', email: 'ann@example.com' }
    const w = mount(SentryPage, {
      props: { event: normalizeSentryEvent(event) },
      global: { stubs: { SentryEventFeedback: true, SentryException: true, SentryPageBreadcrumbs: true } }
    })
    await flushPromises()
    expect(w.get('[data-section="request"]').text()).toContain('visa-4242')
    expect(w.get('[data-section="context"]').text()).toContain('ann@example.com')
    w.unmount()
  })
})
