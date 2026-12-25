import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'

const client = vi.hoisted(() => ({
  state: 'connecting',
  on: vi.fn(),
  emit: (event: string) => client.on.mock.calls.filter(([e]) => e === event).forEach(([, listener]) => listener({}))
}))

vi.mock('@/shared/lib/io', async () => ({
  ...(await vi.importActual<object>('@/shared/lib/io/guard-handler')),
  useCentrifuge: () => ({ centrifuge: client })
}))

// A page that opens while the client is in this state.
const open = async (state: string) => {
  client.state = state
  vi.resetModules()
  const { onXdebugMessage, onXdebugReconnect } = await import('./use-xdebug-bus')
  const reread = vi.fn()
  effectScope().run(() => {
    onXdebugMessage(() => {})
    onXdebugReconnect(reread)
  })
  return reread
}

describe('onXdebugReconnect', () => {
  beforeEach(() => client.on.mockReset())

  // Review of #546: the client may come seconds after the page read its data.
  it('the first connect after the page opened counts too: what came before it was not heard', async () => {
    const reread = await open('connecting')
    client.emit('connected')
    expect(reread).toHaveBeenCalledTimes(1)
  })

  it('a page opened on a live connection reads again only after a drop', async () => {
    const reread = await open('connected')
    expect(reread).not.toHaveBeenCalled()
    client.emit('connected')
    expect(reread).toHaveBeenCalledTimes(1)
  })
})
