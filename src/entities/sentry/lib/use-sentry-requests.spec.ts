import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useEventsStore } from '@/shared/stores'
import { useSentryRequests } from './use-sentry-requests'

const page = { data: [], meta: { total: 0, page: 1, limit: 50 } }

// Server facts: every Sentry list takes the period (`window`) and, since
// buggregator/server #365/#366, the project too — traces, logs, metrics, the
// service map and the tab counts are stored per project.
describe('useSentryRequests: scope', () => {
  const fetchMock = vi.fn(() => Promise.resolve(new Response(JSON.stringify(page))))

  beforeEach(() => {
    setActivePinia(createPinia())
    const store = useEventsStore()
    store.setActiveProjectKey('shop')
    store.setPeriod('7d')
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockClear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const query = () => {
    const [url] = fetchMock.mock.calls[0] as unknown as [string]
    return Object.fromEntries(new URL(url, 'http://x').searchParams)
  }

  it('scopes exceptions by project and period', async () => {
    await useSentryRequests().getExceptionsGrouped({ page: '1' })
    expect(query()).toMatchObject({ project: 'shop', window: '7d', grouped: 'true' })
  })

  it.each(['getTraces', 'getLogs', 'getMetrics'] as const)('%s takes the project and the period', async (fn) => {
    await useSentryRequests()[fn]({ page: '1' })
    expect(query()).toMatchObject({ project: 'shop', window: '7d', page: '1' })
  })

  // #12641: a request sent to two projects had no name in the list of one of them.
  it('traces asked by their ids are found in any project and period', async () => {
    await useSentryRequests().getTracesByIds(['a', 'b'])
    expect(query()).toEqual({ ids: 'a,b', window: 'all' })
  })

  it('scopes the service map by project and the header period', async () => {
    await useSentryRequests().getServiceMap()
    expect(query()).toEqual({ project: 'shop', window: '7d' })
  })

  it('lists the traces of a map edge in the same scope', async () => {
    await useSentryRequests().getServiceMapEdge({ source: 'a', target: 'b', limit: '50', offset: '20' })
    expect(query()).toEqual({ project: 'shop', window: '7d', source: 'a', target: 'b', limit: '50', offset: '20' })
  })

  // A trace can span several projects, and with ?project the server answers 404
  // when the trace has no transaction in that project (e.g. an error's trace
  // started elsewhere). The trace detail always shows the whole trace.
  it('loads a trace detail without the project', async () => {
    await useSentryRequests().getTraceDetail('abc')
    expect(query()).not.toHaveProperty('project')
  })

  // reviewer #361: related_log_count on the trace detail counts every log of
  // the trace; with the header on 15 min an older log must still be listed.
  it('lists a trace\'s logs without the project and the header period', async () => {
    useEventsStore().setPeriod('15m')
    await useSentryRequests().getTraceLogs('abc', 2)
    expect(query()).toEqual({ trace_id: 'abc', page: '2' })
  })

  // The tab badges label the lists, so /counts takes the same scope.
  it('counts by project and period', async () => {
    await useSentryRequests().getCounts()
    expect(query()).toMatchObject({ project: 'shop', window: '7d' })
  })

  it('keeps an explicit time range over the period', async () => {
    await useSentryRequests().getMetrics({ from: '2026-11-01' })
    expect(query()).not.toHaveProperty('window')
  })
})

describe('events store: period', () => {
  it('defaults to all time', () => {
    window.localStorage.clear()
    setActivePinia(createPinia())
    expect(useEventsStore().period).toBe('all')
  })
})

// A trace's logs come off the unified stream GET /api/logs (#9258): Monolog,
// Sentry and OTel lines, as the trace's related_log_count counts them.
describe('useSentryRequests: getTraceLogs', () => {
  const json = (body: unknown) =>
    new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } })
  const fetchMock = vi.fn<(url: string) => Promise<Response>>()
  const call = (i: number) => {
    const url = new URL(fetchMock.mock.calls[i][0], 'http://x')
    return { path: url.pathname, query: Object.fromEntries(url.searchParams) }
  }

  beforeEach(() => {
    setActivePinia(createPinia())
    useEventsStore().setActiveProjectKey('shop')
    useEventsStore().setPeriod('15m')
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockReset()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('asks /api/logs for the trace, the span, the sources and the page; normalises the rows', async () => {
    fetchMock.mockResolvedValue(
      json({
        data: [
          { source: 'monolog', id: 'u1', level: 'warn', level_name: 'WARNING', body: 'slow', channel: 'app', trace_id: 'abc', span_id: null, timestamp: '2026-12-10T10:00:00.120Z', attributes: { context: {}, extra: {} } }
        ],
        meta: { total: 7, page: 2, limit: 100 }
      })
    )
    const res = await useSentryRequests().getTraceLogs('abc', 2, 's1', ['sentry', 'otel'])
    expect(call(0)).toEqual({
      path: '/api/logs',
      query: { trace_id: 'abc', span_id: 's1', source: 'sentry,otel', page: '2' }
    })
    expect(res.meta.total).toBe(7)
    expect(res.data[0]).toMatchObject({ source: 'monolog', level: 'warn', level_name: 'WARNING', channel: 'app', span_id: '' })
  })

  it.each([
    ['404', () => new Response('not found', { status: 404 })],
    ['its web UI', () => new Response('<!doctype html>', { status: 200, headers: { 'Content-Type': 'text/html' } })]
  ])('a server before /api/logs (%s): the Sentry and OTel logs of /api/sentry/logs', async (_, first) => {
    fetchMock.mockResolvedValueOnce(first()).mockResolvedValueOnce(
      json({
        data: [{ id: 'l1', level: 'error', severity_number: 17, body: 'boom', trace_id: 'abc', span_id: 's1', log_ts: '2026-12-10T10:00:00.5Z', attributes: null, source: 'otel', service_name: 'api' }],
        meta: { total: 1, page: 1, limit: 50 }
      })
    )
    const res = await useSentryRequests().getTraceLogs('abc', 1, 's1', ['sentry', 'otel'])
    expect(call(1)).toEqual({ path: '/api/sentry/logs', query: { trace_id: 'abc', span_id: 's1', page: '1' } })
    expect(res).toEqual({
      data: [expect.objectContaining({ source: 'otel', id: 'l1', level: 'error', body: 'boom', span_id: 's1', service_name: 'api', timestamp: '2026-12-10T10:00:00.5Z' })],
      meta: { total: 1 }
    })
  })

  it('a server error is an error, no fallback', async () => {
    fetchMock.mockResolvedValue(new Response('', { status: 500 }))
    await expect(useSentryRequests().getTraceLogs('abc', 1)).rejects.toThrow('500')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
