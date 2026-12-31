import { storeToRefs } from "pinia";
import {useEventsStore, useConnectionStore, useProfileStore, useSettingsStore} from "../../stores";
import type { ServerEvent } from '../../types';
import type { EventId, EventType } from '../../types';
import { useDesktopNotify } from "../desktop-notify";
import { type DeleteOptions, type RpcReply, REST_API_URL, describeLoadError, useCentrifuge, useEventsRequests } from "../io";
import { isRequestOk, isStillRunning } from "../io/request-result";
import { useAppBadge } from "../use-app-badge";
import { useSettings } from "../use-settings";
import { startEventsStream } from "./events-stream";

// One stream per page load; a hot reload of this module stops the old one,
// otherwise every reload adds another set of listeners.
let stopEventsStream: (() => void) | null = null

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    stopEventsStream?.()
    stopEventsStream = null
  })
}

export const useApiTransport = () => {
  const { token } = storeToRefs(useProfileStore())
  const { activeProjectKey: project } = storeToRefs(useEventsStore())

  const createPayload = (additional?: Record<string, unknown>) => {
    const payload = {
      token: token.value,
      project: project.value
    }
    if (additional) {
      Object.assign(payload, additional)
    }
    return payload
  }

  const {centrifuge} = useCentrifuge()
  const eventsStore = useEventsStore()
  const connectionStore = useConnectionStore()
  const appBadge = useAppBadge()
  const desktopNotify = useDesktopNotify()
  const settingsStore = useSettingsStore()
  const {
    getAll,
    getOfKind,
    getSingle,
    deleteAll,
    deleteList,
    deleteByType,
    getServerTime,
    pinEvent: pinEventRest,
    unpinEvent: unpinEventRest,
    releaseRayLock: releaseRayLockRest,
  } = useEventsRequests()

  const getWSConnection = () => connectionStore.isConnectedWS

  // Auto-detect new projects and refresh the project list.
  const detectProject = (event: ServerEvent<unknown>) => {
    if (event.project && !eventsStore.availableProjects.some((p: { key: string }) => p.key === event.project)) {
      const { api: { getProjects } } = useSettings()
      getProjects().then(({ data }) => {
        if (data) {
          eventsStore.setAvailableProjects(data)
        }
      }).catch(() => {})
    }
  }

  if (!stopEventsStream) {
    stopEventsStream = startEventsStream({
      centrifuge,
      isOnScreen: (key) => eventsStore.isOnScreen(key),
      setConnected: (connected) => (connected
        ? connectionStore.addWSConnection()
        : connectionStore.removeWSConnection()),
      onReceived: (event) => {
        detectProject(event)
        // Errors of every project: the person may be looking at another one.
        desktopNotify.onEventReceived(event, settingsStore.isDesktopNotificationsEnabled)
        eventsStore.noteReceived(event)
        if (eventsStore.isOnScreen(event.project)) {
          appBadge.onEventsReceived()
        }
      },
      addEvents: (events) => eventsStore.addList(events),
      dropEvents: (uuids) => eventsStore.dropByIds(uuids),
      dropCleared: (project, notice) => eventsStore.dropCleared(project, notice),
      onDeletedElsewhere: (uuid) => eventsStore.forgetNewEvent(uuid),
      onStored: (project) => eventsStore.noteStored(project),
      onClearedElsewhere: (key) => eventsStore.forgetNew(key),
      // A poll or a resync also tells the page whether the list is current.
      resync: async () => {
        const load = eventsStore.startListLoad()

        try {
          if (eventsStore.applyListLoad(load, await getAll())) {
            eventsStore.setListState('ready')
          }
        } catch (e) {
          if (eventsStore.failListLoad(load)) {
            eventsStore.setListState('error', describeLoadError(e))
          }
          throw e
        }
      },
    })
  }

  // Traces, logs and metrics of the current project; pinned errors stay.
  // Without `project` the server wipes every project's Sentry tables.
  // undefined: the server did not clear them.
  const clearSentryTables = ({ project: key, until, leaving }: DeleteOptions): Promise<Response | undefined> => {
    const headers = { 'X-Auth-Token': token.value }
    const params = new URLSearchParams({
      ...(key ? { project: key } : {}),
      keep_pinned: '1',
      ...(until ? { until: String(until) } : {}),
    })
    return fetch(`${REST_API_URL}/api/sentry/all?${params}`, { method: 'DELETE', headers, ...(leaving ? { keepalive: true } : null) })
      .then((response) => {
        if (response.ok || isStillRunning(response)) {
          return response
        }
        console.error('Sentry clear failed', response.status)
        return undefined
      })
      .catch((e) => {
        console.error('Sentry clear failed', e)
        return undefined
      })
  }

  // A clear counts only when both parts did: the events and, for Sentry, its
  // own tables. Both run together; a failed part makes the answer undefined, one
  // that still runs is the answer when the other is done.
  const withSentryClear = async (clearSentry: boolean, options: DeleteOptions, request: () => Promise<unknown>) => {
    if (!clearSentry) return request()

    const [sentry, result] = await Promise.all([clearSentryTables(options), request()])

    if (!sentry) return undefined
    return isStillRunning(sentry) && isRequestOk(result) ? sentry : result
  }

  // `project` may be named: a clear that waited for «Undo» is for the project
  // it was asked in.
  // By fetch, never by the socket: a big database takes a minute. The socket's
  // client waits 5 s for an answer, and the server answers a socket's requests
  // one by one: a favorite or a Ray «Continue» would wait behind the clear.
  const clearEvents = (type: EventType | undefined, given: DeleteOptions = {}) => {
    const options = { project: project.value, ...given }

    // Errors go with their events. The tables hold the traces, logs, metrics and
    // feedback too: only a clear of everything takes those.
    return withSentryClear(!type, options, () => (type ? deleteByType(type, options) : deleteAll(options)))
  }

  const deleteEventsAll = (options?: DeleteOptions) => clearEvents(undefined, options)

  const deleteEventsList = (uuids: EventId[], given: DeleteOptions = {}) =>
    deleteList(uuids, { project: project.value, ...given })

  const deleteEventsByType = (type: EventType, options?: DeleteOptions) => clearEvents(type, options)

  const pinEvent = (eventId: EventId) => {
    if (getWSConnection()) {
      return centrifuge.rpc(`post:api/event/${eventId}/pin`, createPayload())
    }
    return pinEventRest(eventId)
  }

  const unpinEvent = (eventId: EventId) => {
    if (getWSConnection()) {
      return centrifuge.rpc(`delete:api/event/${eventId}/pin`, createPayload())
    }
    return unpinEventRest(eventId)
  }

  // Ray pause: release the lock (Continue, or Stop with stop_execution).
  // The reply is the server's status and body, over the WebSocket or REST.
  const releaseRayLock = async (hash: string, stopExecution: boolean): Promise<RpcReply> => {
    if (getWSConnection()) {
      const res = await centrifuge.rpc(
        `post:api/ray/locks/${encodeURIComponent(hash)}`,
        createPayload(stopExecution ? { stop_execution: true } : undefined),
      )
      return res.data as RpcReply
    }
    return releaseRayLockRest(hash, stopExecution)
  }

  const rayStopExecution = (hash: string) => releaseRayLock(hash, true)

  const rayContinueExecution = (hash: string) => releaseRayLock(hash, false)

  return {
    getEventsAll: getAll,
    getEventsOfKind: getOfKind,
    getEvent: getSingle,
    getServerTime,
    deleteEventsAll,
    deleteEventsList,
    deleteEventsByType,
    rayStopExecution,
    rayContinueExecution,
    pinEvent,
    unpinEvent,
  }
}
