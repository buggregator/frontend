import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useEventsStore } from '@/shared/stores'
import type { ServerEvent } from '@/shared/types'
import { resetKnownTraces, useOpenedErrors, useSentry } from '../../lib'
import { sentryLaravelMock } from '../../mocks'
import type { Sentry } from '../../types'
import PreviewCard from './preview-card.vue'

// The live trace events: the cards' handlers, called by the test.
const traceHandlers: Array<() => void> = []
vi.mock('../../lib/use-sentry-events-bus', () => ({
  onSentryEvent: (fn: () => void) => traceHandlers.push(fn)
}))

const { normalizeSentryEvent } = useSentry()

const eventWith = (traceId?: string, place: 'contexts' | 'preview' = 'contexts') => {
  const event = structuredClone(sentryLaravelMock) as unknown as ServerEvent<Sentry>
  const contexts = { ...(event.payload.contexts ?? {}) }
  delete contexts.trace
  if (traceId && place === 'contexts') contexts.trace = { trace_id: traceId }
  event.payload.contexts = contexts
  const normalized = normalizeSentryEvent(event)
  if (traceId && place === 'preview') {
    ;(normalized.payload as Sentry & { trace_id?: string }).trace_id = traceId
  }
  return normalized
}

const stubs = {
  PreviewCard: {
    props: ['title', 'subtitle', 'hot'],
    template: '<div :data-hot="hot"><h2>{{ title }}</h2><p>{{ subtitle }}</p><slot /><slot name="facts" /></div>'
  },
  RouterLink: RouterLinkStub
}
const mountCard = (traceId?: string, place: 'contexts' | 'preview' = 'contexts') =>
  mount(PreviewCard, { props: { event: eventWith(traceId, place) }, global: { stubs } })

// The feed card links to the error's trace only when the server has spans of
// it (#9251): an SDK sets a trace id on every error, with tracing or without.
describe('Sentry PreviewCard: trace link', () => {
  let known: string[]
  const urls: URL[] = []
  const fetchMock = vi.fn((url: string) => {
    urls.push(new URL(url, 'http://x'))
    return Promise.resolve(
      new Response(JSON.stringify({ known }), { headers: { 'Content-Type': 'application/json' } })
    )
  })
  const knownCalls = () => urls.filter((u) => u.pathname.endsWith('/traces/known'))

  beforeEach(() => {
    setActivePinia(createPinia())
    useEventsStore().setActiveProjectKey('default')
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockClear()
    urls.length = 0
    traceHandlers.length = 0
    known = []
    resetKnownTraces()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('a trace the server knows: the link', async () => {
    known = ['abc123']
    const w = mountCard('abc123')
    await flushPromises()

    const link = w.get('[data-test="sentry-card-trace"]')
    expect(link.text()).toBe('Trace')
    expect(link.findComponent(RouterLinkStub).props('to')).toEqual({
      name: 'sentry-trace-detail',
      params: { traceId: 'abc123' }
    })
    expect(knownCalls()[0].pathname).toBe('/api/traces/known')
    expect(knownCalls()[0].searchParams.get('ids')).toBe('abc123')
    expect(knownCalls()[0].searchParams.get('project')).toBe('default')
  })

  it('a trace id without spans: no link', async () => {
    const w = mountCard('no-spans')
    await flushPromises()
    expect(w.find('[data-test="sentry-card-trace"]').exists()).toBe(false)
  })

  it('reads the feed preview\'s top-level trace_id', async () => {
    known = ['from-preview']
    const w = mountCard('from-preview', 'preview')
    await flushPromises()
    expect(w.find('[data-test="sentry-card-trace"]').exists()).toBe(true)
  })

  it('no trace id: asks nothing, no link', async () => {
    const w = mountCard()
    await flushPromises()
    expect(w.find('[data-test="sentry-card-trace"]').exists()).toBe(false)
    expect(knownCalls()).toHaveLength(0)
  })

  it('cards on screen together ask once', async () => {
    known = ['a']
    const a = mountCard('a')
    const b = mountCard('b')
    const again = mountCard('a')
    await flushPromises()

    expect(knownCalls()).toHaveLength(1)
    expect(knownCalls()[0].searchParams.get('ids')).toBe('a,b')
    expect(a.find('[data-test="sentry-card-trace"]').exists()).toBe(true)
    expect(again.find('[data-test="sentry-card-trace"]').exists()).toBe(true)
    expect(b.find('[data-test="sentry-card-trace"]').exists()).toBe(false)
  })

  it('the trace comes after the error: the link shows when it arrives', async () => {
    const w = mountCard('late')
    await flushPromises()
    expect(w.find('[data-test="sentry-card-trace"]').exists()).toBe(false)

    known = ['late']
    traceHandlers.forEach((fn) => fn())
    await flushPromises()

    expect(w.find('[data-test="sentry-card-trace"]').exists()).toBe(true)
    expect(knownCalls()).toHaveLength(2)
  })

  it('the server cannot answer: no link', async () => {
    fetchMock.mockImplementationOnce(() => Promise.resolve(new Response('', { status: 500 })))
    const w = mountCard('abc123')
    await flushPromises()
    expect(w.find('[data-test="sentry-card-trace"]').exists()).toBe(false)
  })
})

// The feed card titles a chained exception by the thrown one, the last value
// of the Sentry protocol's list (#9406).
describe('PreviewCard: a chained exception (#9406)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"data":[]}'))))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('shows the thrown exception, not its cause', () => {
    const event = eventWith()
    event.payload.exception = {
      values: [
        { type: 'RuntimeException', value: 'y', stacktrace: { frames: [] } },
        { type: 'PaymentDeclinedException', value: 'x', stacktrace: { frames: [] } }
      ]
    } as Sentry['exception']
    const w = mount(PreviewCard, { props: { event }, global: { stubs } })
    expect(w.get('h2').text()).toBe('PaymentDeclinedException')
    expect(w.get('p').text()).toBe('x')
    w.unmount()
  })
})

describe('Sentry PreviewCard: a message with a stack attached', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('is titled by its text', () => {
    const event = structuredClone(sentryLaravelMock) as unknown as ServerEvent<Sentry>
    const stacktrace = { frames: [{ filename: 'a.php', lineno: 1 }] }
    Object.assign(event.payload, { exception: undefined, message: 'Payment gateway slow', stacktrace })
    const w = mount(PreviewCard, { props: { event: normalizeSentryEvent(event) }, global: { stubs } })
    expect(w.get('h2').text()).toBe('Payment gateway slow')
    expect(w.get('p').text()).toBe('')
  })
})

describe('Sentry PreviewCard: an error nobody opened yet', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"known":[]}'))))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('is marked until it is opened', async () => {
    const w = mountCard()
    expect(w.attributes('data-hot')).toBe('true')
    useOpenedErrors().markOpened(eventWith().id)
    await flushPromises()
    expect(w.attributes('data-hot')).toBe('false')
  })
})

describe('Sentry PreviewCard: the code around the error', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"known":[]}'))))
  })
  afterEach(() => vi.unstubAllGlobals())

  const mountFrames = (frames: object[]) => {
    const event = eventWith()
    event.payload.exception = { values: [{ type: 'E', value: 'x', stacktrace: { frames } }] } as Sentry['exception']
    return mount(PreviewCard, { props: { event }, global: { stubs } })
  }
  const caller = { filename: 'src/Cart.php', lineno: 7, function: 'pay', in_app: true, context_line: 'b' }
  const place = { filename: 'src/Client.php', lineno: 64, function: 'charge', in_app: true, context_line: 'throw' }
  const numbers = (w: ReturnType<typeof mountFrames>) => w.findAll('.code-lines__number').map((n) => Number(n.text()))
  const rows = (w: ReturnType<typeof mountFrames>) => w.findAll('.card-frames li').map((r) => r.text().replace(/\s+/g, ' '))

  it('five lines on each side, the broken one marked, no frames', () => {
    const five = ['1', '2', '3', '4', '5']
    const w = mountFrames([caller, { ...place, pre_context: five, post_context: five }])
    expect(numbers(w)).toEqual([59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69])
    expect(w.get('.code-lines__line--active').text()).toContain('throw')
    expect(rows(w)).toEqual([])
  })

  it('one line only: the frames of the app that led to it', () => {
    const w = mountFrames([{ filename: 'vendor/a.php', in_app: false }, caller, place])
    expect(numbers(w)).toEqual([64])
    expect(rows(w)).toEqual(['src/Client.php:64 in charge', 'src/Cart.php:7 in pay'])
  })

  it('no code at all: the frames', () => {
    const w = mountFrames([{ ...caller, context_line: undefined }, { ...place, context_line: undefined }])
    expect(numbers(w)).toEqual([])
    expect(rows(w)).toHaveLength(2)
  })

  it('one frame with one line: nothing more to show', () => {
    const w = mountFrames([place])
    expect(numbers(w)).toEqual([64])
    expect(rows(w)).toEqual([])
  })
})
