import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { useEventsStore, useSettingsStore } from '@/shared/stores'
import type { LogLine } from './log-line'
import { logLine, monologEvent } from './test-utils'
import { useLogsStream } from './use-logs-stream'

// The Sentry/OTel log notices: the stream's handler and its kinds, called by the test.
const notices: { fn: () => void; kinds: readonly string[] }[] = []
vi.mock('@/entities/sentry/lib', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/entities/sentry/lib')>()),
  onSentryEvent: (fn: () => void, kinds: readonly string[]) => notices.push({ fn, kinds })
}))

describe('useLogsStream', () => {
  let store: ReturnType<typeof useEventsStore>
  const onLines = vi.fn()
  const fetchFresh = vi.fn(() => Promise.resolve([] as LogLine[]))

  beforeEach(() => {
    setActivePinia(createPinia())
    useSettingsStore().availableEvents = ['monolog', 'smtp']
    store = useEventsStore()
    store.setActiveProjectKey('default')
    onLines.mockClear()
    fetchFresh.mockReset()
    fetchFresh.mockImplementation(() => Promise.resolve([]))
    notices.length = 0
  })

  const start = () => effectScope().run(() => useLogsStream({ onLines, fetchFresh }))!
  const notice = async () => {
    notices.forEach((n) => n.fn())
    await flushPromises()
  }

  it('passes new Monolog lines of the project on as log lines, oldest first', () => {
    start()
    store.addList([
      monologEvent('a', { level: 400 }),
      { ...monologEvent('x'), type: 'smtp' },
      monologEvent('y', {}, { project: 'other' }),
      monologEvent('b')
    ])
    expect(onLines).toHaveBeenCalledTimes(1)
    const lines = onLines.mock.calls[0][0] as LogLine[]
    expect(lines.map((l) => [l.source, l.id, l.level])).toEqual([
      ['monolog', 'a', 'error'],
      ['monolog', 'b', 'info']
    ])
  })

  it('a Sentry/OTel log notice fetches the new lines and passes them on', async () => {
    start()
    expect(notices.map((n) => n.kinds)).toEqual([['log']])
    const fresh = [logLine('s1', { source: 'sentry' }), logLine('o1', { source: 'otel' })]
    fetchFresh.mockImplementationOnce(() => Promise.resolve(fresh))
    await notice()
    expect(onLines).toHaveBeenCalledWith(fresh)
  })

  it('a failed refetch is let go', async () => {
    start()
    fetchFresh.mockImplementationOnce(() => Promise.reject(new Error('offline')))
    await notice()
    expect(onLines).not.toHaveBeenCalled()
  })

  it('paused: Monolog lines wait once each, and go on screen oldest first on resume', async () => {
    start()
    store.pause()
    await flushPromises()
    store.addList([monologEvent('a'), monologEvent('b')])
    store.addList([monologEvent('b'), monologEvent('c')])
    expect(onLines).not.toHaveBeenCalled()

    store.resume()
    await flushPromises()
    expect(onLines).toHaveBeenCalledTimes(1)
    expect((onLines.mock.calls[0][0] as LogLine[]).map((l) => l.id)).toEqual(['a', 'b', 'c'])
  })

  it('a new list drops what waited: it has those lines', async () => {
    const s = start()
    store.pause()
    await flushPromises()
    store.addList([monologEvent('a')])
    s.clearBuffer()
    store.resume()
    await flushPromises()
    expect(onLines).not.toHaveBeenCalled()
  })

  it('stops listening with its scope', async () => {
    const scope = effectScope()
    scope.run(() => useLogsStream({ onLines, fetchFresh }))
    scope.stop()
    store.addList([monologEvent('a')])
    fetchFresh.mockImplementationOnce(() => Promise.resolve([logLine('s1', { source: 'sentry' })]))
    await notice()
    expect(onLines).not.toHaveBeenCalled()
  })
})
