import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { onGenAIStored } from './use-genai-events'

type Handler = (ctx: unknown) => void
const handlers = new Set<Handler>()

vi.mock('@/shared/lib/io', () => ({
  guardHandler: (_: string, fn: Handler) => fn,
  useCentrifuge: () => ({
    centrifuge: {
      on: (_: string, h: Handler) => handlers.add(h),
      removeListener: (_: string, h: Handler) => handlers.delete(h)
    }
  })
}))

const publish = (event: string, project = 'shop') =>
  handlers.forEach((h) => h({ data: { event, data: { project } } }))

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

  it('stops with its scope, a pending notice too', () => {
    const { cb, scope } = listen()
    publish('genai.stored')
    scope.stop()
    vi.advanceTimersByTime(5000)
    expect(cb).not.toHaveBeenCalled()
    expect(handlers.size).toBe(0)
  })
})
