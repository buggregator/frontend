import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { useEventsStore } from '@/shared/stores'
import { mcpCall, mcpRun } from '../mocks'
import { useMcpLive } from './use-mcp-live'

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
const emit = (name: string, ctx: unknown = {}) => handlers.forEach((on, h) => on === name && h(ctx))
const publish = (event: string, data: unknown) => emit('publication', { data: { event, data } })

describe('useMcpLive', () => {
  const call = vi.fn()
  const changed = vi.fn()
  const listen = (project?: string) => {
    const scope = effectScope()
    scope.run(() => useMcpLive({ call, changed, project: () => project }))
    return scope
  }
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.useFakeTimers()
    vi.clearAllMocks()
  })
  afterEach(() => {
    vi.useRealTimers()
    handlers.clear()
  })

  it('a call comes at once, with its run; one of another project does not', () => {
    listen('shop')
    const [mine, other] = ['shop', 'blog'].map((project) => ({ call: mcpCall({ project }), run: mcpRun() }))
    publish('mcp.call', other)
    publish('mcp.call', mine)
    expect(call.mock.calls).toEqual([[mine.call, mine.run]])
  })

  it('many changes and a new connection are one reading again', () => {
    listen()
    publish('mcp.changed', { project: 'shop' })
    publish('mcp.changed', { project: 'blog' })
    emit('connected')
    vi.advanceTimersByTime(1000)
    expect(changed).toHaveBeenCalledTimes(1)
  })

  it('paused: nothing is told, and all is read again on the resume', async () => {
    listen()
    useEventsStore().pause()
    await nextTick()
    publish('mcp.call', { call: mcpCall(), run: mcpRun() })
    expect(call).not.toHaveBeenCalled()
    useEventsStore().resume()
    await nextTick()
    expect(changed).toHaveBeenCalledTimes(1)
  })

  it('stops with its component', () => {
    listen().stop()
    expect(handlers.size).toBe(0)
  })
})
