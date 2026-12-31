import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useConnectionStore, useEventsStore } from '../../stores'
import { EventTypes } from '../../types'
import { useApiTransport } from './use-api-transport'

const rpc = vi.fn(() => Promise.resolve({ data: { status: true } }))

vi.mock('../io', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../io')>()),
  useCentrifuge: () => ({ centrifuge: { state: 'connected', on: vi.fn(), removeListener: vi.fn(), rpc } }),
}))

describe('useApiTransport: clears and deletes, the socket up', () => {
  const fetchMock = vi.fn(() => Promise.resolve(new Response('{}')))

  beforeEach(() => {
    setActivePinia(createPinia())
    useEventsStore().setActiveProjectKey('default')
    useConnectionStore().addWSConnection()
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockClear()
    rpc.mockClear()
  })

  const sentryClearCalls = () =>
    (fetchMock.mock.calls as unknown as [string, RequestInit][])
      .filter(([url]) => url.includes('/api/sentry/all'))
      .map(([url, init]) => `${init.method} ${new URL(url).pathname}${new URL(url).search}`)

  const eventsClears = () =>
    (fetchMock.mock.calls as unknown as [string, RequestInit][])
      .filter(([url]) => url.endsWith('/api/events'))
      .map(([, init]) => ({ method: init.method, ...JSON.parse(String(init.body)) }))

  // #14413: the socket's client gives up after 5 s, a big database takes a
  // minute, and what else the socket is asked waits behind it.
  it('never goes by the socket', async () => {
    const { deleteEventsAll, deleteEventsByType, deleteEventsList } = useApiTransport()
    await Promise.all([deleteEventsAll(), deleteEventsByType(EventTypes.Smtp), deleteEventsList(['a'])])

    expect(rpc).not.toHaveBeenCalled()
    expect(eventsClears()).toHaveLength(3)
  })

  // Pinned events stay on the server, all of them, not only the ones loaded
  // in the browser: the server keeps them with `keep_pinned`.
  it('passes keep_pinned to the server when asked', async () => {
    await useApiTransport().deleteEventsByType(EventTypes.Smtp, { keepPinned: true })
    await useApiTransport().deleteEventsAll({ keepPinned: true })

    expect(eventsClears()).toEqual([
      { method: 'DELETE', type: 'smtp', project: 'default', keep_pinned: true },
      { method: 'DELETE', project: 'default', keep_pinned: true },
    ])
  })

  it('carries the bound and the project of a clear that waited, to both addresses', async () => {
    await useApiTransport().deleteEventsAll({ keepPinned: true, project: 'shop', until: 100.5 })

    expect(eventsClears()).toEqual([{ method: 'DELETE', project: 'shop', keep_pinned: true, until: 100.5 }])
    expect(sentryClearCalls()).toEqual(['DELETE /api/sentry/all?project=shop&keep_pinned=1&until=100.5'])
  })

  it('deletes events by name, with keepalive when the page is left', async () => {
    await useApiTransport().deleteEventsList(['a'], { keepPinned: true, until: 100 })
    await useApiTransport().deleteEventsList(['b'], { keepPinned: true, leaving: true })

    expect(eventsClears()).toEqual([
      { method: 'DELETE', uuids: ['a'], project: 'default', keep_pinned: true, until: 100 },
      { method: 'DELETE', uuids: ['b'], project: 'default', keep_pinned: true },
    ])
    const inits = (fetchMock.mock.calls as unknown as [string, RequestInit][]).map(([, init]) => init.keepalive)
    expect(inits).toEqual([undefined, true])
  })

  it('a delete by name of every project does not name the one on screen', async () => {
    await useApiTransport().deleteEventsList(['a'], { keepPinned: true, project: undefined })
    expect(eventsClears()).toEqual([{ method: 'DELETE', uuids: ['a'], keep_pinned: true }])
  })

  it('undefined as the project means every project, not the one on screen', async () => {
    await useApiTransport().deleteEventsAll({ keepPinned: true, project: undefined })

    expect(sentryClearCalls()).toEqual(['DELETE /api/sentry/all?keep_pinned=1'])
  })

  it('a page that is left sends with keepalive', async () => {
    await useApiTransport().deleteEventsAll({ keepPinned: true, until: 100, leaving: true })

    const calls = fetchMock.mock.calls as unknown as [string, RequestInit][]
    expect(calls).toHaveLength(2)
    expect(calls.every(([, init]) => init.keepalive === true && init.method === 'DELETE')).toBe(true)
  })

  // `DELETE /api/sentry/all` without a project wipes every project's traces,
  // logs and metrics.
  it('clears the Sentry tables of the current project only, keeping pinned errors', async () => {
    await useApiTransport().deleteEventsAll()

    expect(sentryClearCalls()).toEqual(['DELETE /api/sentry/all?project=default&keep_pinned=1'])
  })

  // They hold the traces, logs, metrics and feedback too.
  it('a clear of the errors leaves the Sentry tables alone', async () => {
    await useApiTransport().deleteEventsByType(EventTypes.Sentry)

    expect(sentryClearCalls()).toEqual([])
    expect(eventsClears()).toEqual([{ method: 'DELETE', type: 'sentry', project: 'default' }])
  })

  // The order of the calls: the Sentry tables, then the events.
  const answers = (sentry: Response, events: Response) =>
    fetchMock.mockResolvedValueOnce(sentry).mockResolvedValueOnce(events)

  // Review of #308: Clear said ok even when the Sentry tables stayed.
  it('fails Clear when the Sentry tables could not be cleared', async () => {
    answers(new Response('{}', { status: 500 }), new Response('{}'))

    expect(await useApiTransport().deleteEventsAll({ keepPinned: true })).toBeUndefined()
  })

  it('passes the events answer through when the Sentry tables were cleared', async () => {
    const answer = new Response('{}')
    answers(new Response('{}'), answer)

    expect(await useApiTransport().deleteEventsAll({ keepPinned: true })).toBe(answer)
  })

  it('a proxy that gave up on the Sentry tables does not hide a refusal of the events', async () => {
    const late = new Response('', { status: 504 })
    answers(late, new Response('{}'))
    expect(await useApiTransport().deleteEventsAll()).toBe(late)

    const refused = new Response('{}', { status: 500 })
    answers(late, refused)
    expect(await useApiTransport().deleteEventsAll()).toBe(refused)
  })
})

describe('useApiTransport: a Ray lock, the socket up', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useConnectionStore().addWSConnection()
    rpc.mockClear()
  })

  // The name comes from the client's `create_lock`: any string.
  it.each(['a/b', 'a?b', '100%'])('names the lock %j whole', async (name) => {
    await useApiTransport().rayContinueExecution(name)

    expect(rpc).toHaveBeenCalledWith(`post:api/ray/locks/${encodeURIComponent(name)}`, expect.anything())
  })
})
