import {storeToRefs} from "pinia";
import {useEventsStore, useProfileStore} from "../../stores";
import { MAX_EVENTS_COUNT } from "../../stores/events";
import type { KindReply } from "../../stores/events/kind-list";
import type { EventId, EventType, ServerEvent } from '../../types';
import { filtersToParams } from "../feed-filters/feed-filters";
import { REST_API_URL } from "./constants";

export class EventsLoadError extends Error {
  constructor(public readonly status: number, message = `The server answered ${status}`) {
    super(message)
    this.name = 'EventsLoadError'
  }
}

// keepPinned: the server keeps every pinned event (buggregator/server #365).
// project: another one than on screen now (undefined: every project).
// until: only what came at that server time or before (server #594).
// leaving: the page goes away, the browser finishes the request without it.
export type DeleteOptions = {
  keepPinned?: boolean
  project?: string
  until?: number
  leaving?: boolean
}

// The options as the server reads them, over REST and the WebSocket.
const clearPayload = ({ keepPinned, project, until }: DeleteOptions) => ({
  ...(project ? { project } : null),
  ...(keepPinned ? { keep_pinned: true } : null),
  ...(until ? { until } : null),
})

/** An HTTP reply as the WebSocket RPC bridge wraps it: status code and parsed body. */
export type RpcReply = { code: number, data: unknown }

// Values of each facet key with their event counts, under the feed's
// project, period and filters (a key's own filter does not narrow its list).
export type FacetCounts = Record<string, { value: string, count: number }[]>

// `to`: that time and older. A server gives the chosen period up for it, so
// its start goes along.
export type KindAsk = { type: EventType, limit: number, to?: number, from?: number }

type TUseEventsRequests = () => {
  getAll: () => Promise<ServerEvent<unknown>[]>,
  getOfKind: (ask: KindAsk) => Promise<KindReply>,
  getFacets: () => Promise<FacetCounts>,
  hasAny: () => Promise<boolean>,
  getServerTime: () => Promise<number | null>,
  getSingle: (id: EventId) => Promise<ServerEvent<unknown> | null>,
  getByTrace: (traceId: string) => Promise<ServerEvent<unknown>[]>,
  deleteAll: (options?: DeleteOptions) => Promise<void | Response>,
  deleteList: (uuids: EventId[], options?: DeleteOptions) => Promise<void | Response>,
  deleteByType: (type: EventType, options?: DeleteOptions) => Promise<void | Response>,
  pinEvent: (id: EventId) => Promise<void | Response>,
  unpinEvent: (id: EventId) => Promise<void | Response>,
  replayHttpDump: (id: EventId) => Promise<void | Response>,
  releaseRayLock: (name: string, stopExecution: boolean) => Promise<RpcReply>,
}


export const useEventsRequests: TUseEventsRequests = () => {
  const { token } = storeToRefs(useProfileStore())

  const { activeProjectKey: project, period, filters } = storeToRefs(useEventsStore())

  // Read at request time: the token is loaded (or changed by a login) after
  // this composable was created.
  const headers = () => ({ "X-Auth-Token": token.value })
  const getEventRestUrl = (param: string): string => `${REST_API_URL}/api/event/${param}${project.value ? `?project=${encodeURIComponent(project.value)}` : ''}`
  // The period goes to the server as ?window=. Without it the backend returns
  // the whole project, which is tens of megabytes of JSON per project click.
  // The feed filters (frontend#225) go along: the server returns only what
  // matches them.
  const feedParams = (): URLSearchParams => {
    const params = new URLSearchParams()
    if (project.value) {
      params.set('project', project.value)
    }
    if (period.value) {
      params.set('window', period.value)
    }
    filtersToParams(filters.value).forEach(([key, value]) => params.append(key, value))
    return params
  }
  const getEventsRestUrl = (): string => `${REST_API_URL}/api/events`

  // A failed load throws: an empty list would read as "no events" and wipe
  // what the page shows.
  // `limit`: the most the server gives at once, when it has a limit of its own.
  const getPreviews = (params: URLSearchParams, asked: number): Promise<KindReply> => {
    params.set('limit', String(asked))
    return fetch(`${REST_API_URL}/api/events/preview?${params}`, { headers: headers() })
      .then(async (response) => {
        if (!response.ok) {
          throw new EventsLoadError(response.status)
        }

        const body = await response.json()

        if (!Array.isArray(body?.data)) {
          throw new EventsLoadError(response.status, 'Unexpected answer from the server')
        }

        return { events: body.data, limit: body.meta?.limit || asked, from: body.meta?.from }
      })
  }

  const getAll = async () => {
    const { events, limit } = await getPreviews(feedParams(), MAX_EVENTS_COUNT)
    useEventsStore().serverLimit = limit
    return events
  }

  const getOfKind = ({ type, limit, to, from }: KindAsk) => {
    const params = feedParams()
    params.set('type', type)
    if (to) params.set('to', String(to))
    if (from) params.set('from', String(from))
    return getPreviews(params, limit)
  }

  // About a second on 100k events: asked when the filter list opens, not on
  // every event.
  const getFacets = () => fetch(`${REST_API_URL}/api/events/facets?${feedParams()}`, { headers: headers() })
    .then(async (response) => {
      if (!response.ok) {
        throw new EventsLoadError(response.status)
      }
      const body = await response.json()
      return (body?.data ?? {}) as FacetCounts
    })

  // Whether the project has any event at all, whatever the period: the
  // empty home shows only for a project with none (#6012).
  const hasAny = () => {
    const params = new URLSearchParams({ limit: '1' })
    if (project.value) {
      params.set('project', project.value)
    }
    return fetch(`${REST_API_URL}/api/events/preview?${params}`, { headers: headers() })
      .then(async (response) => {
        if (!response.ok) {
          throw new EventsLoadError(response.status)
        }
        const body = await response.json()
        return Array.isArray(body?.data) && body.data.length > 0
      })
  }

  // The server's clock, unix seconds. null: a server without this address, which
  // answers 404 or its page; it knows no `until` either.
  const getServerTime = () => fetch(`${REST_API_URL}/api/events/cursor`, { headers: headers() })
    .then(async (response) => {
      if (!response.ok && response.status !== 404) {
        throw new EventsLoadError(response.status)
      }
      const body = response.ok ? await response.json().catch(() => null) : null
      return typeof body?.timestamp === 'number' ? body.timestamp as number : null
    })

  // Events of other modules that belong to one request (#6714): Monolog
  // records, mails and HTTP dumps that carry its trace id. Previews: the
  // timeline needs their headline only.
  const getByTrace = (traceId: string) => {
    // window=all: the server's default window (UI_DEFAULT_WINDOW) would
    // hide the events of an older request.
    const params = new URLSearchParams({ trace: traceId, window: 'all' })
    if (project.value) {
      params.set('project', project.value)
    }
    return fetch(`${REST_API_URL}/api/events/preview?${params}`, { headers: headers() })
      .then(async (response) => {
        if (!response.ok) {
          throw new EventsLoadError(response.status)
        }
        const body = await response.json()
        if (!Array.isArray(body?.data)) {
          throw new EventsLoadError(response.status, 'Unexpected answer from the server')
        }
        return body.data as ServerEvent<unknown>[]
      })
  }

  // null: the server has no such event (deleted, cleared, a wrong link).
  // Any other failure throws, so the page can tell the two apart.
  const getSingle = (id: EventId) => fetch(getEventRestUrl(id), { headers: headers() })
    .then(async (response) => {
      if (response.status === 404) {
        return null
      }
      if (!response.ok) {
        throw new EventsLoadError(response.status)
      }
      return (await response.json()) as ServerEvent<unknown>
    })

  // The server clears events only through `DELETE /api/events`; the body says
  // what to clear (no `type` and no `uuids`: every event of the project).
  const deleteEvents = (body: { type?: EventType, uuids?: EventId[] }, options: DeleteOptions = {}) => fetch(getEventsRestUrl(), {
    method: 'DELETE',
    ...(options.leaving ? { keepalive: true } : null),
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...body,
      ...clearPayload({ project: project.value, ...options }),
    })
  })
    .catch((err) => {
      console.error('Fetch Error', err)
    })

  const deleteAll = (options?: DeleteOptions) => deleteEvents({}, options)

  const deleteList = (uuids: EventId[], options?: DeleteOptions) => deleteEvents({ uuids }, options)

  const deleteByType = (type: EventType, options?: DeleteOptions) => deleteEvents({ type }, options)

  const pinEvent = (id: EventId) => fetch(`${REST_API_URL}/api/event/${id}/pin`, {
    method: 'POST',
    headers: headers(),
  }).catch((err) => {
    console.error('Pin Error', err)
  })

  // Ray pause: release the lock. The reply's status and body as they came.
  const releaseRayLock = async (name: string, stopExecution: boolean): Promise<RpcReply> => {
    const res = await fetch(`${REST_API_URL}/api/ray/locks/${encodeURIComponent(name)}`, {
      method: 'POST',
      headers: { ...headers(), 'Content-Type': 'application/json' },
      body: JSON.stringify(stopExecution ? { stop_execution: true } : {}),
    })
    return { code: res.status, data: await res.json().catch(() => null) }
  }

  const unpinEvent = (id: EventId) => fetch(`${REST_API_URL}/api/event/${id}/pin`, {
    method: 'DELETE',
    headers: headers(),
  }).catch((err) => {
    console.error('Unpin Error', err)
  })

  const replayHttpDump = (id: EventId): Promise<void | Response> =>
    fetch(`${REST_API_URL}/api/http-dump/${id}/replay`, {
      method: 'POST',
      headers: headers(),
    }).catch((err) => {
      console.error('Replay Error', err)
    })

  return {
    getAll,
    getOfKind,
    getFacets,
    hasAny,
    getServerTime,
    getSingle,
    getByTrace,
    deleteAll,
    deleteList,
    deleteByType,
    pinEvent,
    unpinEvent,
    replayHttpDump,
    releaseRayLock,
  }
}
