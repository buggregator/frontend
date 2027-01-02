import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const answer = (status: number, body: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status }))

// What it has asked is kept for the page load: each test starts a new one.
const load = async () => (await import('./use-xdebug-enabled')).useXdebugEnabled

describe('useXdebugEnabled', () => {
  beforeEach(() => {
    vi.resetModules()
    setActivePinia(createPinia())
  })
  afterEach(() => vi.unstubAllGlobals())

  it('is off until the server says that the proxy runs, and asks once for all', async () => {
    const fetch = answer(200, { enabled: true })
    vi.stubGlobal('fetch', fetch)
    const useXdebugEnabled = await load()

    const enabled = useXdebugEnabled()
    expect(enabled.value).toBe(false)
    expect(useXdebugEnabled()).toBe(enabled)

    await vi.waitFor(() => expect(enabled.value).toBe(true), { timeout: 4000 })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['switched off', 200, { enabled: false }],
    ['not known to an older server', 404, null]
  ])('stays off when the proxy is %s', async (_, status, body) => {
    const fetch = answer(status, body)
    vi.stubGlobal('fetch', fetch)
    const enabled = (await load())()

    await vi.waitFor(() => expect(fetch).toHaveBeenCalled(), { timeout: 4000 })
    await new Promise((done) => setTimeout(done))
    expect(enabled.value).toBe(false)
  })
})
