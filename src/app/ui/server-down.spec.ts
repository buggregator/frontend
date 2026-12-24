import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ServerDown from './server-down.vue'

describe('ServerDown', () => {
  const reload = vi.fn()
  beforeEach(() => {
    vi.useFakeTimers()
    reload.mockClear()
    vi.stubGlobal('location', { ...window.location, reload })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('counts down, asks by itself, and counts again while there is no answer', async () => {
    const ask = vi.fn(() => Promise.reject(new TypeError('no')))
    vi.stubGlobal('fetch', ask)
    const page = mount(ServerDown, { props: { reason: 'The server cannot be reached.' } })
    expect(page.text()).toContain('It tries again in 5 s.')

    await vi.advanceTimersByTimeAsync(2000)
    expect(page.text()).toContain('It tries again in 3 s.')
    expect(ask).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(3000)
    expect(ask).toHaveBeenCalledTimes(1)
    expect(page.text()).toContain('It tries again in 5 s.')
    expect(reload).not.toHaveBeenCalled()
    page.unmount()
  })

  it.each([
    ['a page of a proxy', () => new Response('<html></html>')],
    ['an error', () => new Response('{}', { status: 502 })]
  ])('does not start over on %s', async (_, answer) => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(answer())))
    const page = mount(ServerDown, { props: { reason: '' } })

    await page.get('button').trigger('click')
    await vi.advanceTimersByTimeAsync(12_000)

    expect(reload).not.toHaveBeenCalled()
    expect(page.text()).toContain('It tries again in')
    page.unmount()
  })

  it('starts the app over once the server answers, and stops asking when it is gone', async () => {
    const ask = vi.fn(() => Promise.resolve(new Response('{}')))
    vi.stubGlobal('fetch', ask)
    const page = mount(ServerDown, { props: { reason: '' } })
    await page.get('button').trigger('click')
    await flushPromises()
    expect(reload).toHaveBeenCalledTimes(1)

    page.unmount()
    await vi.advanceTimersByTimeAsync(20_000)
    expect(ask).toHaveBeenCalledTimes(1)
  })
})
