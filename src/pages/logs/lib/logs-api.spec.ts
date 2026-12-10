import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { REST_API_URL } from '@/shared/lib/io'
import { useEventsStore, useProfileStore } from '@/shared/stores'
import { LogsLoadError, logsParams, useLogsApi } from './logs-api'
import { parseLogsQuery } from './logs-filters'

const json = (body: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  )

describe('logsParams', () => {
  const f = parseLogsQuery({
    q: 'order',
    source: ['sentry', 'otel'],
    level: ['error', 'warning'],
    channel: 'payments',
    service: 'checkout-api',
    trace: 't1',
    window: '3h'
  })

  it('sends every filter as the server names it, lists comma-separated', () => {
    expect(decodeURIComponent(logsParams(f, 'shop').toString())).toBe(
      'project=shop&window=3h&trace_id=t1&source=sentry,otel&level=warn,error&channel=payments&service=checkout-api&search=order'
    )
  })

  it('without search: the window and the trace only; all time sends window=all', () => {
    // No window would let the server apply its ui.default_window (e.g. 24h).
    expect(logsParams({ ...f, window: 'all' }, undefined, { search: false }).toString()).toBe(
      'window=all&trace_id=t1'
    )
  })
})

describe('useLogsApi', () => {
  const fetchMock = vi.fn((_url: string, _init?: RequestInit) => json({ data: [] }))
  const url = (i = 0) =>
    decodeURIComponent(String(fetchMock.mock.calls[i][0]).replace(REST_API_URL, ''))

  beforeEach(() => {
    setActivePinia(createPinia())
    useEventsStore().setActiveProjectKey('shop')
    useProfileStore().setToken('t0k')
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockClear()
  })
  afterEach(() => vi.unstubAllGlobals())

  const f = parseLogsQuery({ q: 'card' })

  it('lists a page of lines with the token and the project', async () => {
    fetchMock.mockImplementationOnce(() =>
      json({
        data: [{ source: 'sentry', id: 's1', level: 'error', body: 'Boom' }],
        meta: { total: 42, page: 2, limit: 200 }
      })
    )
    const page = await useLogsApi().list(f, 2)
    expect(url()).toBe('/api/logs?project=shop&window=1h&search=card&limit=200&page=2')
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>)['X-Auth-Token']).toBe(
      't0k'
    )
    expect(page.total).toBe(42)
    expect(page.rows[0]).toMatchObject({ source: 'sentry', id: 's1', level: 'error', channel: '' })
  })

  it('the live refetch asks only the sources it is given', async () => {
    await useLogsApi().list(parseLogsQuery({ level: 'error' }), 1, {
      limit: 100,
      sources: ['sentry', 'otel']
    })
    expect(url()).toBe('/api/logs?project=shop&window=1h&source=sentry,otel&level=error&limit=100')
  })

  it('reads facets and the histogram with its bucket', async () => {
    fetchMock.mockImplementationOnce(() => json({ level: { error: 2 }, source: { otel: 1 } }))
    expect(await useLogsApi().facets(f)).toEqual({ level: { error: 2 }, source: { otel: 1 } })
    expect(url(0)).toBe('/api/logs/facets?project=shop&window=1h&search=card')

    fetchMock.mockImplementationOnce(() =>
      json({ bucket: 1800, data: [{ t: 1, total: 2, error: 1 }] })
    )
    expect(await useLogsApi().histogram(f)).toEqual({
      bucket: 1800,
      data: [{ t: 1, total: 2, error: 1 }]
    })
    expect(url(1)).toBe('/api/logs/histogram?project=shop&window=1h&search=card&bucket=60')
  })

  it('a server without facets or histogram (404): null, no error', async () => {
    fetchMock.mockImplementation(() => json({}, 404))
    expect(await useLogsApi().facets(f)).toBeNull()
    expect(await useLogsApi().histogram(f)).toBeNull()
    await expect(useLogsApi().list(f)).rejects.toEqual(new LogsLoadError(404))
    fetchMock.mockImplementation(() => json({ data: [] }))
  })

  // Found on a stand: an unknown path falls through to the web UI with 200.
  it('a server that answers its web UI for facets or histogram: null, no error', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(new Response('<!doctype html><html></html>', { headers: { 'Content-Type': 'text/html' } }))
    )
    expect(await useLogsApi().facets(f)).toBeNull()
    expect(await useLogsApi().histogram(f)).toBeNull()
    fetchMock.mockImplementation(() => json({ data: [] }))
  })

  it('asks whether the project has any log, whatever the window', async () => {
    fetchMock.mockImplementationOnce(() => json({ data: [{}] }))
    expect(await useLogsApi().hasAny()).toBe(true)
    expect(url()).toBe('/api/logs?limit=1&window=all&project=shop')
  })

  it('a failed answer throws', async () => {
    fetchMock.mockImplementationOnce(() => json({}, 500))
    await expect(useLogsApi().list(f)).rejects.toEqual(new LogsLoadError(500))
  })
})
