import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { useEventsStore } from '@/shared/stores'
import { resetKindCounts, useKindCounts } from './use-kind-counts'

vi.mock('./use-sentry-events-bus', () => ({ onSentryEvent: vi.fn() }))

const answer = { exceptions: 3, traces: 16, logs: 5, metrics: 0 }

const mountReader = (enabled = true) => {
  let api!: ReturnType<typeof useKindCounts>
  mount(
    defineComponent({
      setup() {
        api = useKindCounts(enabled)
        return () => h('div')
      }
    })
  )
  return () => api
}

describe('useKindCounts (#9245)', () => {
  const fetchMock = vi.fn(() => Promise.resolve(new Response(JSON.stringify(answer))))
  const countCalls = () =>
    (fetchMock.mock.calls as unknown as [string][]).filter(([url]) => url.includes('/api/sentry/counts')).length

  beforeEach(() => {
    setActivePinia(createPinia())
    resetKindCounts()
    fetchMock.mockClear()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('null until the server answers, then errors / traces / logs', async () => {
    const api = mountReader()
    expect(api().counts.value).toBeNull()

    await flushPromises()

    expect(api().counts.value).toEqual({ errors: 3, traces: 16, logs: 0 })
  })

  // #9237: Home and the Sentry menu entry add traces and Sentry/OTel logs.
  it('stored: the server\'s traces and Sentry/OTel logs, null until it answers', async () => {
    const api = mountReader()
    expect(api().stored.value).toBeNull()
    await flushPromises()
    expect(api().stored.value).toEqual({ traces: 16, logs: 5 })
  })

  it('two readers (menu and Home) ask once', async () => {
    mountReader()
    mountReader()
    await flushPromises()

    expect(countCalls()).toBe(1)
  })

  it('a failed refresh keeps the last numbers and says so', async () => {
    const api = mountReader()
    await flushPromises()

    fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError('offline')))
    useEventsStore().setPeriod('1h')
    await flushPromises()

    expect(api().counts.value).toEqual({ errors: 3, traces: 16, logs: 0 })
    expect(api().failed.value).toBe(true)
  })

  it('a reader turned off asks nothing (#433 review)', async () => {
    mountReader(false)
    await flushPromises()
    expect(countCalls()).toBe(0)
  })
})
