import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useEventsStore, useProfileStore } from '../../stores'
import { EventTypes } from '../../types'
import { REST_API_URL } from './constants'
import { EventsLoadError, useEventsRequests } from './use-events-requests'

// The server clears events only through `DELETE /api/events` with a JSON body
// (`type`, `project`, `uuids`); `/api/events/preview` has no DELETE route.
describe('useEventsRequests: REST delete', () => {
  const fetchMock = vi.fn(() => Promise.resolve(new Response('{"status":true}')))

  beforeEach(() => {
    setActivePinia(createPinia())
    useEventsStore().setActiveProjectKey('default')
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockClear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const lastCall = () => {
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    return { url, method: init.method, body: JSON.parse(String(init.body)) }
  }

  it('deleteAll clears the project through DELETE /api/events', async () => {
    await useEventsRequests().deleteAll()

    expect(lastCall()).toEqual({
      url: `${REST_API_URL}/api/events`,
      method: 'DELETE',
      body: { project: 'default' },
    })
  })

  it('deleteByType sends the type and the project to DELETE /api/events', async () => {
    await useEventsRequests().deleteByType(EventTypes.Sentry)

    expect(lastCall()).toEqual({
      url: `${REST_API_URL}/api/events`,
      method: 'DELETE',
      body: { type: 'sentry', project: 'default' },
    })
  })

  it('deleteAll and deleteByType pass keep_pinned', async () => {
    await useEventsRequests().deleteByType(EventTypes.Smtp, { keepPinned: true })
    expect(lastCall().body).toEqual({ type: 'smtp', project: 'default', keep_pinned: true })

    fetchMock.mockClear()
    await useEventsRequests().deleteAll({ keepPinned: true })
    expect(lastCall().body).toEqual({ project: 'default', keep_pinned: true })
  })

  it('deleteList sends the uuids and the project to DELETE /api/events', async () => {
    await useEventsRequests().deleteList(['a', 'b'])

    expect(lastCall()).toEqual({
      url: `${REST_API_URL}/api/events`,
      method: 'DELETE',
      body: { uuids: ['a', 'b'], project: 'default' },
    })
  })
})

describe('useEventsRequests: getAll', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns the events of the answer', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"data":[{"uuid":"a"}]}'))))

    expect(await useEventsRequests().getAll()).toEqual([{ uuid: 'a' }])
  })

  // An error answer used to become an empty list, which wiped the page.
  it('throws on an error answer instead of returning no events', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"error":"db"}', { status: 500 }))))

    await expect(useEventsRequests().getAll()).rejects.toBeInstanceOf(EventsLoadError)
  })

  // Audit 1.10: the token was read once, when the composable was created.
  it('sends the token the store holds at request time', async () => {
    const fetchMock = vi.fn((..._args: unknown[]) => Promise.resolve(new Response('{"data":[]}')))
    vi.stubGlobal('fetch', fetchMock)
    const requests = useEventsRequests()
    useProfileStore().setToken('late-token')

    await requests.getAll()

    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(init.headers).toEqual({ 'X-Auth-Token': 'late-token' })
  })
})

// Audit 5.13: every failure became the joke 404 page.
describe('useEventsRequests: getSingle', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns null when the server has no such event', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"error":"event not found"}', { status: 404 }))))

    expect(await useEventsRequests().getSingle('a')).toBeNull()
  })

  it('throws with the status on a server error', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{}', { status: 500 }))))

    await expect(useEventsRequests().getSingle('a')).rejects.toMatchObject({ status: 500 })
  })

  // A raw `&` cuts the name short, a raw `%` makes the query unreadable.
  it.each(['a&b', '100%', 'a b#c+d'])('sends the project %j whole', async (project) => {
    const fetchMock = vi.fn((_url: string) => Promise.resolve(new Response('{}')))
    vi.stubGlobal('fetch', fetchMock)
    useEventsStore().setActiveProjectKey(project)

    await useEventsRequests().getSingle('a')

    expect(fetchMock.mock.calls[0][0]).toBe(`${REST_API_URL}/api/event/a?project=${encodeURIComponent(project)}`)
  })
})

// The events of one request (#6715): previews filtered by the trace facet.
describe('useEventsRequests: getByTrace', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useEventsStore().setActiveProjectKey('default')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('asks the previews for the trace and the project', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response('{"data":[{"uuid":"m1"}]}')))
    vi.stubGlobal('fetch', fetchMock)

    const events = await useEventsRequests().getByTrace('abc123')

    const [url] = fetchMock.mock.calls[0] as unknown as [string]
    expect(url).toBe(`${REST_API_URL}/api/events/preview?trace=abc123&window=all&project=default`)
    expect(events).toEqual([{ uuid: 'm1' }])
  })

  it('throws on a failed answer instead of reading it as no events', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('', { status: 500 }))))

    await expect(useEventsRequests().getByTrace('abc123')).rejects.toBeInstanceOf(EventsLoadError)
  })
})
