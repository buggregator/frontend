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
  const matches = (l: LogLine) => l.level === 'error' || l.level === 'fatal'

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

  const start = () => effectScope().run(() => useLogsStream({ matches, onLines, fetchFresh }))!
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

  it('paused: buffers WebSocket and notice lines once each and counts the ones that match', async () => {
    const s = start()
    s.setPaused(true)
    store.addList([monologEvent('a', { level: 400 }), monologEvent('b'), monologEvent('c')])
    store.addList([monologEvent('c'), monologEvent('d', { level: 500 })])
    fetchFresh.mockImplementation(() =>
      Promise.resolve([
        logLine('s1', { source: 'sentry', level: 'error' }),
        logLine('o1', { source: 'otel' })
      ])
    )
    await notice()
    // The same lines again on the next notice: not counted twice.
    await notice()
    expect(onLines).not.toHaveBeenCalled()
    expect(s.bufferedCount.value).toBe(6)
    expect(s.bufferedMatchCount.value).toBe(3)
  })

  it('show them: the buffer goes on screen oldest first and the stream is live again', async () => {
    const s = start()
    s.setPaused(true)
    store.addList([monologEvent('a'), monologEvent('b')])
    fetchFresh.mockImplementationOnce(() => Promise.resolve([logLine('s1', { source: 'sentry' })]))
    await notice()
    s.showBuffered()
    expect((onLines.mock.calls[0][0] as LogLine[]).map((l) => l.id)).toEqual(['a', 'b', 's1'])
    expect(s.paused.value).toBe(false)
    expect(s.bufferedCount.value).toBe(0)
  })

  it('stops listening with its scope', async () => {
    const scope = effectScope()
    scope.run(() => useLogsStream({ matches, onLines, fetchFresh }))
    scope.stop()
    store.addList([monologEvent('a')])
    fetchFresh.mockImplementationOnce(() => Promise.resolve([logLine('s1', { source: 'sentry' })]))
    await notice()
    expect(onLines).not.toHaveBeenCalled()
  })
})
