import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia, storeToRefs } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import { useEventsStore } from '@/shared/stores'
import { LOGS_PAGE_SIZE } from './logs-api'
import { parseLogsQuery, type LogsFilters } from './logs-filters'
import { logLine, logsServer, type LogsReply } from './test-utils'
import { useLogsData } from './use-logs-data'

describe('useLogsData', () => {
  let reply: LogsReply
  const fetchMock = vi.fn(logsServer(() => reply))
  const urls = () => fetchMock.mock.calls.map(([u]) => decodeURIComponent(String(u)))

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockClear()
    reply = {}
  })
  afterEach(() => vi.unstubAllGlobals())

  const start = (query: Record<string, string | string[]> = {}) => {
    const filters = ref<LogsFilters>(parseLogsQuery(query))
    const store = useEventsStore()
    store.setActiveProjectKey('default')
    const { activeProjectKey: project } = storeToRefs(store)
    const data = effectScope().run(() => useLogsData(filters, project, 10))!
    return { filters, data }
  }
  const ids = (data: ReturnType<typeof start>['data']) => data.rows.value.map((l) => l.id)

  it('loads the lines and counts matches over the picked levels, of all lines in the window', async () => {
    reply = {
      list: [logLine('a'), logLine('b', { source: 'otel' })],
      facets: { level: { error: 6, info: 30, warn: 0 } },
      base: { level: { error: 10, info: 90 } }
    }
    const { data } = start({ q: 'card', level: 'error' })
    expect(data.state.value).toBe('loading')
    await flushPromises()
    expect(data.state.value).toBe('ready')
    expect(ids(data)).toEqual(['a', 'b'])
    expect(data.matchCount.value).toBe(6)
    expect(data.totalCount.value).toBe(100)
    expect(data.hasAnyLogs.value).toBe(true)
  })

  it('a server without facets and histogram (404): the list total, no chart, no «of N»', async () => {
    reply = { list: [logLine('a')], total: 37, noStats: true }
    const { data } = start({ q: 'card' })
    await flushPromises()
    expect(data.state.value).toBe('ready')
    expect(data.facets.value).toBeNull()
    expect(data.histogram.value).toBeNull()
    expect(data.matchCount.value).toBe(37)
    expect(data.totalCount.value).toBeNull()
  })

  it('an empty window of a project with no log at all is the first run', async () => {
    reply = { list: [], facets: {}, any: [] }
    const { data } = start()
    await flushPromises()
    expect(data.hasAnyLogs.value).toBe(false)

    reply = { list: [], facets: {}, any: [{}] }
    await data.load()
    expect(data.hasAnyLogs.value).toBe(true)
  })

  it('loads again when a filter or the project changes; a late reply is dropped', async () => {
    reply = { list: [logLine('old')], facets: {} }
    const { filters, data } = start()
    filters.value = parseLogsQuery({ q: 'x' })
    reply = { list: [logLine('new')], facets: {} }
    await flushPromises()
    expect(ids(data)).toEqual(['new'])

    useEventsStore().setActiveProjectKey('shop')
    await flushPromises()
    expect(urls().some((u) => u.includes('project=shop'))).toBe(true)
  })

  it('shows an error state when the server fails', async () => {
    reply = { status: 500 }
    const { data } = start()
    await flushPromises()
    expect(data.state.value).toBe('error')
    expect(data.error.value).toBe('The server answered 500')
  })

  it('live lines that match go on top, newest first, once by source and id; the counts follow', async () => {
    vi.useFakeTimers()
    reply = { list: [logLine('a', { level: 'error' })], facets: {} }
    const { data } = start({ level: ['error', 'fatal'] })
    await flushPromises()
    const calls = fetchMock.mock.calls.length

    data.addLines([
      logLine('x', { level: 'error' }),
      logLine('skip'),
      logLine('y', { level: 'fatal', source: 'sentry' }),
      logLine('a', { level: 'error' }),
      // Same id, other source: another line.
      logLine('a', { level: 'error', source: 'otel' })
    ])
    expect(data.rows.value.map((l) => `${l.source}:${l.id}`)).toEqual([
      'otel:a',
      'sentry:y',
      'monolog:x',
      'monolog:a'
    ])
    vi.advanceTimersByTime(20)
    await flushPromises()
    expect(fetchMock.mock.calls.length).toBeGreaterThan(calls)
    vi.useRealTimers()
  })

  it('live lines go in by their time: a Sentry line older than the newest Monolog line lands below it', async () => {
    reply = { list: [logLine('a', { timestamp: '2026-11-22T13:00:00.000Z' })], facets: {} }
    const { data } = start({ q: 'line' })
    await flushPromises()

    // Monolog over the WebSocket at once.
    data.addLines([logLine('m1', { timestamp: '2026-11-22T13:00:05.000Z' })])
    // Sentry and OTel on the later notice: one older than m1, one newer, one
    // a repeat, one that does not match the search, one without a time.
    data.addLines([
      logLine('s1', { source: 'sentry', timestamp: '2026-11-22T13:00:02.000Z' }),
      logLine('o1', { source: 'otel', timestamp: '2026-11-22T13:00:07.000Z' }),
      logLine('m1', { timestamp: '2026-11-22T13:00:05.000Z' }),
      logLine('s2', { source: 'sentry', body: 'other', timestamp: '2026-11-22T13:00:03.000Z' }),
      logLine('s3', { source: 'sentry', timestamp: '' })
    ])
    expect(data.rows.value.map((l) => `${l.source}:${l.id}`)).toEqual([
      'sentry:s3',
      'otel:o1',
      'monolog:m1',
      'sentry:s1',
      'monolog:a'
    ])
  })

  it('loads the next page; lines that repeat after a shift are dropped', async () => {
    reply = { list: Array.from({ length: LOGS_PAGE_SIZE }, (_, i) => logLine(`p${i}`)), facets: {} }
    const { data } = start()
    await flushPromises()
    expect(data.hasMore.value).toBe(true)

    reply = { list: [logLine(`p${LOGS_PAGE_SIZE - 1}`), logLine('older')], facets: {} }
    await data.loadMore()
    expect(urls().at(-1)).toContain('page=2')
    expect(data.rows.value).toHaveLength(LOGS_PAGE_SIZE + 1)
    expect(data.rows.value.at(-1)?.id).toBe('older')
    expect(data.hasMore.value).toBe(false)
  })

  describe('fetchFresh (a Sentry/OTel log notice)', () => {
    it('asks the newest Sentry and OTel lines under the filters, returns the new ones oldest first', async () => {
      reply = { list: [logLine('s1', { source: 'sentry' })], facets: {} }
      const { data } = start({ q: 'boom' })
      await flushPromises()

      reply = {
        list: [
          logLine('o3', { source: 'otel' }),
          logLine('s2', { source: 'sentry' }),
          logLine('s1', { source: 'sentry' })
        ]
      }
      const fresh = await data.fetchFresh()
      expect(fresh.map((l) => l.id)).toEqual(['s2', 'o3'])
      expect(urls().at(-1)).toContain('source=sentry,otel')
      expect(urls().at(-1)).toContain('search=boom')
      expect(urls().at(-1)).toContain('limit=100')
    })

    it('asks nothing when only Monolog is picked; keeps a picked source', async () => {
      reply = { list: [], facets: {}, any: [{}] }
      const monolog = start({ source: 'monolog' }).data
      await flushPromises()
      const calls = fetchMock.mock.calls.length
      expect(await monolog.fetchFresh()).toEqual([])
      expect(fetchMock.mock.calls.length).toBe(calls)

      const otel = start({ source: 'otel' }).data
      await flushPromises()
      await otel.fetchFresh()
      expect(urls().at(-1)).toContain('source=otel&')
    })

    it('with older pages on the server, a line below the last one shown is not new', async () => {
      reply = {
        list: Array.from({ length: LOGS_PAGE_SIZE }, (_, i) =>
          logLine(`p${i}`, { timestamp: '2026-11-22T13:00:00.500Z' })
        ),
        facets: {}
      }
      const { data } = start()
      await flushPromises()
      reply = {
        list: [
          logLine('new', { source: 'otel', timestamp: '2026-11-22T13:00:01.000Z' }),
          logLine('old', { source: 'otel', timestamp: '2026-11-22T12:00:00.000Z' })
        ]
      }
      expect((await data.fetchFresh()).map((l) => l.id)).toEqual(['new'])
    })
  })
})
