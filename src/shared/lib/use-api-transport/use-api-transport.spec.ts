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

describe('useApiTransport: delete over WebSocket', () => {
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

  // Pinned events stay on the server, all of them, not only the ones loaded
  // in the browser: the server keeps them with `keep_pinned`.
  it('passes keep_pinned to the server when asked', async () => {
    await useApiTransport().deleteEventsByType(EventTypes.Smtp, { keepPinned: true })
    await useApiTransport().deleteEventsAll({ keepPinned: true })

    expect(rpc).toHaveBeenNthCalledWith(
      1,
      'delete:api/events',
      expect.objectContaining({ type: 'smtp', project: 'default', keep_pinned: true }),
    )
    expect(rpc).toHaveBeenNthCalledWith(
      2,
      'delete:api/events',
      expect.objectContaining({ project: 'default', keep_pinned: true }),
    )
  })

  it('carries the bound and the project of a clear that waited, to both addresses', async () => {
    await useApiTransport().deleteEventsAll({ keepPinned: true, project: 'shop', until: 100.5 })

    expect(rpc).toHaveBeenCalledWith('delete:api/events', { token: '', project: 'shop', keep_pinned: true, until: 100.5 })
    expect(sentryClearCalls()).toEqual(['DELETE /api/sentry/all?project=shop&keep_pinned=1&until=100.5'])
  })

  it('deletes events by name, by fetch when the page is left', async () => {
    await useApiTransport().deleteEventsList(['a'], { keepPinned: true, until: 100 })
    expect(rpc).toHaveBeenCalledWith('delete:api/events', { token: '', project: 'default', uuids: ['a'], keep_pinned: true, until: 100 })

    await useApiTransport().deleteEventsList(['b'], { keepPinned: true, leaving: true })
    expect(rpc).toHaveBeenCalledOnce()
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toMatch(/\/api\/events$/)
    expect(init).toMatchObject({ method: 'DELETE', keepalive: true, body: JSON.stringify({ uuids: ['b'], project: 'default', keep_pinned: true }) })
  })

  it('a delete by name of every project does not name the one on screen', async () => {
    await useApiTransport().deleteEventsList(['a'], { keepPinned: true, project: undefined })
    expect(rpc).toHaveBeenCalledWith('delete:api/events', { token: '', uuids: ['a'], keep_pinned: true })
  })

  it('undefined as the project means every project, not the one on screen', async () => {
    await useApiTransport().deleteEventsAll({ keepPinned: true, project: undefined })

    expect(sentryClearCalls()).toEqual(['DELETE /api/sentry/all?keep_pinned=1'])
  })

  it('a page that is left sends by fetch with keepalive, not by the socket', async () => {
    await useApiTransport().deleteEventsAll({ keepPinned: true, until: 100, leaving: true })

    expect(rpc).not.toHaveBeenCalled()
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
    expect(rpc).toHaveBeenCalledWith('delete:api/events', expect.objectContaining({ type: 'sentry', project: 'default' }))
  })

  // Without `type` the server clears every event of the project.
  it('deleteEventsByType sends the type with the RPC', async () => {
    await useApiTransport().deleteEventsByType(EventTypes.Smtp)

    expect(rpc).toHaveBeenCalledWith(
      'delete:api/events',
      expect.objectContaining({ type: 'smtp', project: 'default' }),
    )
  })

  it('deleteEventsAll sends no type', async () => {
    await useApiTransport().deleteEventsAll()

    expect(rpc).toHaveBeenCalledWith(
      'delete:api/events',
      expect.not.objectContaining({ type: expect.anything() }),
    )
  })

  // Review of #308: Clear said ok even when the Sentry tables stayed.
  it('fails Clear when the Sentry tables could not be cleared', async () => {
    rpc.mockResolvedValueOnce({ data: { code: 200, data: { status: true } } } as never)
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 500 }))

    expect(await useApiTransport().deleteEventsAll({ keepPinned: true })).toBeUndefined()
  })

  it('passes the events answer through when the Sentry tables were cleared', async () => {
    const answer = { data: { code: 200, data: { status: true } } }
    rpc.mockResolvedValueOnce(answer as never)

    expect(await useApiTransport().deleteEventsAll({ keepPinned: true })).toBe(answer)
  })
})
