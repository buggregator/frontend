import type { Centrifuge } from 'centrifuge'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createLiveClient } from './live-client'

// A client that says «connected» to those who listen at that moment.
const fakeCentrifuge = () => {
  const listeners: [string, (ctx: unknown) => void][] = []
  const client = {
    state: 'disconnected',
    on: (event: string, listener: () => void) => void listeners.push([event, listener]),
    removeListener: (event: string, listener: () => void) =>
      void listeners.splice(listeners.findIndex(([e, l]) => e === event && l === listener), 1),
    emit: (event: string, ctx?: unknown) => listeners.filter(([e]) => e === event).forEach(([, l]) => l(ctx)),
    connect: vi.fn(() => {
      client.state = 'connected'
      client.emit('connected')
    }),
    rpc: vi.fn(async () => ({ data: 'done' }))
  }
  return client
}

const setup = () => {
  const real = fakeCentrifuge()
  let arrive!: () => void
  let fail!: () => void
  const create = vi.fn(
    () =>
      new Promise<Centrifuge>((resolve, reject) => {
        arrive = () => resolve(real as unknown as Centrifuge)
        fail = () => reject(new Error('offline'))
      })
  )
  return { real, create, live: createLiveClient(create), arrive: () => arrive(), fail: () => fail() }
}

describe('createLiveClient', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })
  const pass = (ms = 0) => vi.advanceTimersByTimeAsync(ms)

  it('is «connecting» until the client is there; who listens early hears the first connect', async () => {
    const { live, real, arrive } = setup()
    const early = vi.fn()
    const gone = vi.fn()
    live.on('connected', early)
    live.on('connected', gone)
    live.removeListener('connected', gone)
    expect(live.state).toBe('connecting')

    arrive()
    await pass()
    expect(live.state).toBe('connected')
    expect(real.connect).toHaveBeenCalledTimes(1)
    expect(early).toHaveBeenCalledTimes(1)
    expect(gone).not.toHaveBeenCalled()
  })

  it('later listeners go to the client itself, and leave it', async () => {
    const { live, real, arrive } = setup()
    arrive()
    await pass()
    const late = vi.fn()
    live.on('publication', late)
    real.emit('publication', { data: 1 })
    live.removeListener('publication', late)
    real.emit('publication', { data: 2 })
    expect(late.mock.calls).toEqual([[{ data: 1 }]])
  })

  it('a call made early is sent once the client is there', async () => {
    const { live, real, arrive } = setup()
    const answer = live.rpc('get:api/version', { a: 1 })
    await pass()
    expect(real.rpc).not.toHaveBeenCalled()
    arrive()
    await expect(answer).resolves.toEqual({ data: 'done' })
    expect(real.rpc).toHaveBeenCalledWith('get:api/version', { a: 1 })
  })

  it('a load that failed is tried again by itself, each time later, with the listeners kept', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { live, create, arrive, fail } = setup()
    const early = vi.fn()
    live.on('connected', early)
    fail()
    await pass(999)
    expect(create).toHaveBeenCalledTimes(1)
    await pass(1)
    expect(create).toHaveBeenCalledTimes(2)
    fail()
    await pass(1999)
    expect(create).toHaveBeenCalledTimes(2)
    expect(live.state).toBe('connecting')
    await pass(1)
    arrive()
    await pass()
    expect(create).toHaveBeenCalledTimes(3)
    expect(early).toHaveBeenCalledTimes(1)
  })
})
