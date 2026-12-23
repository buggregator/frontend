import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { onGenAIStored } from './use-genai-events'

type Handler = (ctx: unknown) => void
const handlers = new Map<Handler, string>()

vi.mock('@/shared/lib/io', () => ({
  guardHandler: (_: string, fn: Handler) => fn,
  useCentrifuge: () => ({
    centrifuge: {
      on: (name: string, h: Handler) => handlers.set(h, name),
      removeListener: (_: string, h: Handler) => handlers.delete(h)
    }
  })
}))

const emit = (name: string, ctx: unknown) =>
  handlers.forEach((on, h) => on === name && h(ctx))
const publish = (event: string, project = 'shop') =>
  emit('publication', { data: { event, data: { project } } })

describe('onGenAIStored', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    handlers.clear()
  })

  const listen = (project?: string) => {
    const cb = vi.fn()
    const scope = effectScope()
    scope.run(() => onGenAIStored(cb, () => project))
    return { cb, scope }
  }

  it('a burst is one notice, a second after it starts', () => {
    const { cb } = listen()
    publish('genai.stored')
    vi.advanceTimersByTime(600)
    publish('genai.stored')
    expect(cb).not.toHaveBeenCalled()
    vi.advanceTimersByTime(400)
    expect(cb).toHaveBeenCalledTimes(1)
  })

  it('a steady stream does not hold the notice back', () => {
    const { cb } = listen()
    for (let i = 0; i < 30; i++) {
      publish('genai.stored')
      vi.advanceTimersByTime(100)
    }
    expect(cb.mock.calls.length).toBeGreaterThanOrEqual(2)
  })

  it('ignores other notices and other projects', () => {
    const { cb } = listen('shop')
    publish('sentry.stored')
    publish('genai.stored', 'docs')
    vi.advanceTimersByTime(5000)
    expect(cb).not.toHaveBeenCalled()
  })

  it('a new connection counts as a notice: what came while it was down is lost', () => {
    const { cb } = listen('shop')
    emit('connected', {})
    vi.advanceTimersByTime(1000)
    expect(cb).toHaveBeenCalledTimes(1)
  })

  it('stops with its scope, a pending notice too', () => {
    const { cb, scope } = listen()
    publish('genai.stored')
    scope.stop()
    vi.advanceTimersByTime(5000)
    expect(cb).not.toHaveBeenCalled()
    expect(handlers.size).toBe(0)
  })
})
