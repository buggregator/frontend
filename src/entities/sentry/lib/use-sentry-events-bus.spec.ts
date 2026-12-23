import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Handler = (ctx: unknown) => void
let publish: Handler

vi.mock('@/shared/lib/io', () => ({
  guardHandler: (_: string, fn: Handler) => fn,
  useCentrifuge: () => ({
    centrifuge: {
      on: (_: string, h: Handler) => {
        publish = h
      },
    },
  }),
}))

vi.mock('vue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue')>()),
  onUnmounted: () => {}
}))

const store = vi.hoisted(() => ({ current: { isPaused: false } }))
vi.mock('@/shared/stores', async () => {
  const { reactive } = await import('vue')
  return { useEventsStore: () => (store.current = reactive(store.current)) }
})

const sentryEvent = () => publish({ data: { event: 'event.received', data: { type: 'sentry' } } })
const stored = (...kinds: string[]) =>
  publish({ data: { event: 'sentry.stored', data: { project: 'default', kinds } } })

describe('onSentryEvent', () => {
  let onSentryEvent: typeof import('./use-sentry-events-bus').onSentryEvent

  beforeEach(async () => {
    store.current = { isPaused: false }
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-06T12:00:00Z'))
    vi.resetModules()
    ;({ onSentryEvent } = await import('./use-sentry-events-bus'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('notifies 1s after the first event after a quiet period', () => {
    const cb = vi.fn()
    onSentryEvent(cb)

    sentryEvent()
    vi.advanceTimersByTime(999)
    expect(cb).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(cb).toHaveBeenCalledTimes(1)
  })

  // #11898: one pause for every Sentry page.
  it('paused: one call waits for the resume; the menu’s numbers go on', async () => {
    const cb = vi.fn()
    const menu = vi.fn()
    onSentryEvent(cb)
    onSentryEvent(menu, undefined, { whilePaused: true })
    store.current.isPaused = true
    await Promise.resolve()
    for (let i = 0; i < 3; i++) {
      sentryEvent()
      vi.advanceTimersByTime(11000)
    }
    expect(cb).not.toHaveBeenCalled()
    expect(menu).toHaveBeenCalledTimes(3)

    store.current.isPaused = false
    await Promise.resolve()
    expect(cb).toHaveBeenCalledTimes(1)
  })

  it('notifies at most once per 10s on a continuous stream', () => {
    const cb = vi.fn()
    onSentryEvent(cb)

    // one event every 200ms for 25s
    for (let t = 0; t < 25000; t += 200) {
      sentryEvent()
      vi.advanceTimersByTime(200)
    }

    // at 1s, 11s, 21s
    expect(cb).toHaveBeenCalledTimes(3)
  })

  // Audit 1.5: a delete or a clear made elsewhere left Sentry lists stale.
  it('notifies after a delete or a clear, once per burst', () => {
    const cb = vi.fn()
    onSentryEvent(cb)

    publish({ data: { event: 'event.deleted', data: { uuid: 'a', project: 'default' } } })
    publish({ data: { event: 'events.cleared', data: null } })
    vi.advanceTimersByTime(1000)

    expect(cb).toHaveBeenCalledTimes(1)
  })

  it('ignores events of other types', () => {
    const cb = vi.fn()
    onSentryEvent(cb)

    publish({ data: { event: 'event.received', data: { type: 'monolog' } } })
    vi.advanceTimersByTime(20000)

    expect(cb).not.toHaveBeenCalled()
  })

  it('notifies only the listeners of the kinds that were stored', () => {
    const onLog = vi.fn()
    const onMetric = vi.fn()
    const onAny = vi.fn()
    onSentryEvent(onLog, ['log'])
    onSentryEvent(onMetric, ['metric'])
    onSentryEvent(onAny)

    stored('metric')
    vi.advanceTimersByTime(1000)

    expect(onMetric).toHaveBeenCalledTimes(1)
    expect(onAny).toHaveBeenCalledTimes(1)
    expect(onLog).not.toHaveBeenCalled()
  })

  it('collects the kinds of a burst and notifies each listener once', () => {
    const onLog = vi.fn()
    const onError = vi.fn()
    onSentryEvent(onLog, ['log'])
    onSentryEvent(onError, ['error'])

    stored('log')
    sentryEvent()
    stored('log', 'trace')
    vi.advanceTimersByTime(1000)

    expect(onLog).toHaveBeenCalledTimes(1)
    expect(onError).toHaveBeenCalledTimes(1)
  })

  it('does not notify an error listener for stored rows', () => {
    const onError = vi.fn()
    onSentryEvent(onError, ['error'])

    stored('log', 'metric', 'trace')
    vi.advanceTimersByTime(20000)

    expect(onError).not.toHaveBeenCalled()
  })

  it('ignores a stored notice without known kinds', () => {
    const cb = vi.fn()
    onSentryEvent(cb)

    stored('profile')
    publish({ data: { event: 'sentry.stored', data: { project: 'default' } } })
    vi.advanceTimersByTime(20000)

    expect(cb).not.toHaveBeenCalled()
  })

  it('notifies every listener after a delete, whatever its kinds', () => {
    const onLog = vi.fn()
    onSentryEvent(onLog, ['log'])

    publish({ data: { event: 'event.deleted', data: { uuid: 'a', project: 'default' } } })
    vi.advanceTimersByTime(1000)

    expect(onLog).toHaveBeenCalledTimes(1)
  })
})
