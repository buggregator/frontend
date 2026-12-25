import { storeToRefs } from "pinia";
import {useEventsStore, useConnectionStore, useProfileStore, useSettingsStore} from "../../stores";
import type { ServerEvent } from '../../types';
import type { EventId, EventType } from '../../types';
import { useDesktopNotify } from "../desktop-notify";
import { type DeleteOptions, type RpcReply, REST_API_URL, clearPayload, describeLoadError, useCentrifuge, useEventsRequests } from "../io";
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
    getSingle,
    deleteAll,
    deleteList,
    deleteSingle,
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

  const deleteEvent = (eventId: EventId) => {
    if (getWSConnection()) {
      return centrifuge.rpc(`delete:api/event/${eventId}`, createPayload())
    }

    return deleteSingle(eventId);
  }

  // Traces, logs and metrics of the current project; pinned errors stay.
  // Without `project` the server wipes every project's Sentry tables.
  // Resolves true when the server cleared them.
  const clearSentryTables = ({ project: key, until, leaving }: DeleteOptions): Promise<boolean> => {
    const headers = { 'X-Auth-Token': token.value }
    const params = new URLSearchParams({
      ...(key ? { project: key } : {}),
      keep_pinned: '1',
      ...(until ? { until: String(until) } : {}),
    })
    return fetch(`${REST_API_URL}/api/sentry/all?${params}`, { method: 'DELETE', headers, ...(leaving ? { keepalive: true } : null) })
      .then((response) => {
        if (!response.ok) {
          console.error('Sentry clear failed', response.status)
        }
        return response.ok
      })
      .catch((e) => {
        console.error('Sentry clear failed', e)
        return false
      })
  }

  // A clear counts only when both parts did: the events and, for Sentry, its
  // own tables. Both run together; a failed part makes the answer undefined.
  const withSentryClear = async (clearSentry: boolean, options: DeleteOptions, request: () => Promise<unknown>) => {
    const [sentryOk, result] = await Promise.all([
      clearSentry ? clearSentryTables(options) : Promise.resolve(true),
      request(),
    ])

    return sentryOk ? result : undefined
  }

  // `project` may be named: a clear that waited for «Undo» is for the project
  // it was asked in. A page that is left has only fetch to finish a request.
  const clearEvents = (type: EventType | undefined, given: DeleteOptions = {}) => {
    const options = { project: project.value, ...given }

    // Errors go with their events. The tables hold the traces, logs, metrics and
    // feedback too: only a clear of everything takes those.
    return withSentryClear(!type, options, () => {
      if (getWSConnection() && !options.leaving) {
        return centrifuge.rpc(`delete:api/events`, {
          token: token.value,
          ...(type ? { type } : null),
          ...clearPayload(options),
        })
      }
      return type ? deleteByType(type, options) : deleteAll(options)
    })
  }

  const deleteEventsAll = (options?: DeleteOptions) => clearEvents(undefined, options)

  const deleteEventsList = (uuids: EventId[]) => {
    if (!uuids.length) {
      return Promise.resolve();
    }

    if (uuids.length === 1) {
      return deleteEvent(uuids[0]);
    }

    if (getWSConnection()) {
      return centrifuge.rpc(`delete:api/events`, createPayload({ uuids }))
    }

    return deleteList(uuids);
  }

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
        `post:api/ray/locks/${hash}`,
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
    getEvent: getSingle,
    getServerTime,
    deleteEvent,
    deleteEventsAll,
    deleteEventsList,
    deleteEventsByType,
    rayStopExecution,
    rayContinueExecution,
    pinEvent,
    unpinEvent,
  }
}
