import type { ClientEvents, PublicationContext } from 'centrifuge'
import type { EventId, ServerEvent } from '../../types'
import { guardHandler } from '../io/guard-handler'

type Emitter = {
  state: string
  on<E extends keyof ClientEvents>(event: E, listener: ClientEvents[E]): unknown
  removeListener<E extends keyof ClientEvents>(event: E, listener: ClientEvents[E]): unknown
}

// With a time bound only: the bound, and what else narrowed the clear.
export type ClearNotice = { until: number; uuids?: EventId[]; type?: string; keep_pinned?: boolean }

export type EventsStreamOptions = {
  centrifuge: Emitter
  // Whether the list shows this project now; asked at the moment it matters.
  isOnScreen: (project: string | null | undefined) => boolean
  setConnected: (connected: boolean) => void
  // Every received event, any project (badge, new project detection).
  onReceived?: (event: ServerEvent<unknown>) => void
  addEvents: (events: ServerEvent<unknown>[]) => void
  dropEvents: (uuids: EventId[]) => void
  // A clear in a project on screen that says which events went.
  dropCleared?: (project: string | undefined, notice: ClearNotice) => void
  // A delete or a clear in a project that is not on screen.
  onDeletedElsewhere?: (uuid: EventId) => void
  onClearedElsewhere?: (project: string) => void
  // Rows stored without a feed event: traces, logs, calls to models.
  onStored?: (project: string | undefined) => void
  // Fetch the list from the server again and replace the local one.
  resync: () => Promise<unknown>
  flushInterval?: number
  resyncDelay?: number
  pollInterval?: number
}

const isErrorOnly = (kinds: unknown) =>
  Array.isArray(kinds) && kinds.length > 0 && kinds.every((kind) => kind === 'error')

// Live list over the WebSocket, kept honest with the server:
// - new events are batched (flushInterval) and only those of the
//   project on screen are added, also when the project changed while they waited;
// - a delete or a clear made elsewhere (another tab, the API) reaches this
//   list: `event.deleted` drops the event, `events.cleared` those it names, and
//   the list is fetched again;
// - after a reconnect the list is fetched again: events that came during the
//   drop were never pushed. While disconnected it is polled over REST.
export const startEventsStream = (options: EventsStreamOptions) => {
  const {
    centrifuge,
    isOnScreen,
    setConnected,
    onReceived,
    addEvents,
    dropEvents,
    dropCleared,
    onDeletedElsewhere,
    onClearedElsewhere,
    onStored,
    resync,
    flushInterval = 500,
    resyncDelay = 300,
    pollInterval = 10000,
  } = options

  let buffer: ServerEvent<unknown>[] = []
  let flushTimer: ReturnType<typeof setTimeout> | null = null
  let resyncTimer: ReturnType<typeof setTimeout> | null = null
  let pollTimer: ReturnType<typeof setInterval> | null = null
  let wasConnected = false

  const runResync = () => {
    resync().catch((e) => console.error(e))
  }

  const scheduleResync = () => {
    if (resyncTimer) {
      clearTimeout(resyncTimer)
    }
    resyncTimer = setTimeout(() => {
      resyncTimer = null
      runResync()
    }, resyncDelay)
  }

  const stopPolling = () => {
    if (pollTimer) {
      clearInterval(pollTimer)
      pollTimer = null
    }
  }

  const startPolling = () => {
    if (!pollTimer) {
      pollTimer = setInterval(runResync, pollInterval)
    }
  }

  const flush = () => {
    flushTimer = null
    const events = buffer.filter((event) => isOnScreen(event.project))
    buffer = []

    if (events.length) {
      addEvents(events)
    }
  }

  // A connect after a drop, or after polling because the socket was not up
  // at start: events stored meanwhile were never pushed.
  const onConnected = () => {
    setConnected(true)

    if (wasConnected || pollTimer) {
      scheduleResync()
    }
    stopPolling()
    wasConnected = true
  }

  const onDisconnected = () => {
    setConnected(false)
    startPolling()
  }

  // Any message proves the connection is up.
  const onMessage = () => setConnected(true)

  const onPublication = (ctx: PublicationContext) => {
    const name = ctx.data?.event
    const data = ctx.data?.data

    if (name === 'event.received') {
      if (!data) return

      onReceived?.(data)

      if (isOnScreen(data.project)) {
        buffer.push(data)
        if (!flushTimer) {
          flushTimer = setTimeout(flush, flushInterval)
        }
      }
      return
    }

    // An error has its own «event.received».
    if (name === 'genai.stored' || (name === 'sentry.stored' && !isErrorOnly(data?.kinds))) {
      onStored?.(data?.project)
      return
    }

    if (name === 'event.deleted') {
      if (!data?.uuid) return

      if (isOnScreen(data.project)) {
        dropEvents([data.uuid])
      } else {
        onDeletedElsewhere?.(data.uuid)
      }
      return
    }

    // The channel says which project; `uuids`: these events only.
    if (name === 'events.cleared') {
      const project = ctx.channel?.replace(/^events\.project\./, '')

      if (!project || isOnScreen(project)) {
        // At once: an open event of these must not stay for a list to come.
        if (data?.until) dropCleared?.(project, data)
        scheduleResync()
      } else if (data?.uuids) {
        data.uuids.forEach((uuid: EventId) => onDeletedElsewhere?.(uuid))
      } else {
        onClearedElsewhere?.(project)
      }
    }
  }

  // An exception in a handler would stop the client for good (centrifuge-js 5.8).
  const handlers = {
    connected: guardHandler('connected', onConnected),
    connecting: guardHandler('connecting', onDisconnected),
    disconnected: guardHandler('disconnected', onDisconnected),
    message: guardHandler('message', onMessage),
    publication: guardHandler('publication', onPublication),
  }

  centrifuge.on('connected', handlers.connected)
  centrifuge.on('connecting', handlers.connecting)
  centrifuge.on('disconnected', handlers.disconnected)
  centrifuge.on('message', handlers.message)
  centrifuge.on('publication', handlers.publication)

  // centrifuge emits "connecting" inside connect(), before these listeners
  // exist, and a failed retry emits nothing new: read the state once.
  if (centrifuge.state !== 'connected') {
    onDisconnected()
  }

  return () => {
    centrifuge.removeListener('connected', handlers.connected)
    centrifuge.removeListener('connecting', handlers.connecting)
    centrifuge.removeListener('disconnected', handlers.disconnected)
    centrifuge.removeListener('message', handlers.message)
    centrifuge.removeListener('publication', handlers.publication)
    stopPolling()
    ;[flushTimer, resyncTimer].forEach((timer) => timer && clearTimeout(timer))
  }
}
