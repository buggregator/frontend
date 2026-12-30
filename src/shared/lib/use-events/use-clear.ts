import { useEventsStore } from '../../stores'
import type { PendingClear } from '../../stores/events'
import type { EventId, EventType } from '../../types'
import { isRequestOk, isStillRunning } from '../io/request-result'
import { showToast, showWhile } from '../toast'
import { offerUndo } from '../undo'
import { useApiTransport } from '../use-api-transport'
import { waitingClears } from '../waiting-clears'
import { clearedText } from './cleared-text'

let isWatchingPage = false
const watchPage = (reload: () => void) => {
  if (isWatchingPage) return
  isWatchingPage = true
  window.addEventListener('pagehide', () => [...waitingClears].forEach((clear) => clear.leave()))
  // Back from the browser's cache: the clear has been sent since.
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) reload()
  })
}

const deletedText = (n: number) => (n === 1 ? 'Event deleted' : `${n} events deleted`)

const NOT_DELETED = 'Could not delete the events'

const LATER = 'The server is still at it: the events go when it is done'

type RemoveOptions = {
  message?: string
  // «Undo», or the server refused: for a page with a list of its own.
  onBack?: () => void
}

// «Clear» and «Delete» without a question. The server cannot give events back,
// so they go from the screen at once and the request leaves when the «Undo»
// line does, bounded by the server's time of the click: what comes meanwhile,
// or was updated since, stays.
export const useClear = () => {
  const store = useEventsStore()
  const { deleteEventsAll, deleteEventsByType, deleteEventsList, getServerTime, getEventsAll } =
    useApiTransport()

  const reload = async () => {
    const load = store.startListLoad()
    try {
      store.applyListLoad(load, await getEventsAll())
    } catch (e) {
      console.error(e)
      store.failListLoad(load)
    }
  }

  type Request = (options: { until?: number; leaving: boolean }) => Promise<unknown>
  type Texts = Pick<Parameters<typeof offerUndo>[0], 'message' | 'failure' | 'gather' | 'coversGathered'>

  const startClear = (clear: PendingClear, texts: Texts, request: Request, onBack?: () => void) => {
    watchPage(reload)
    // The server has no clock to ask: an old one, which knows no bound either.
    // Events named one by one need no bound to be the right ones.
    let isUnbounded = !!clear.isByIds
    const timeOfClick = getServerTime().then(
      (time) => {
        clear.until = time
        if (time === null) isUnbounded = true
      },
      (e) => {
        if (!clear.isByIds) throw e
      }
    )
    // Read again in `send`; here only so that it is never «unhandled».
    timeOfClick.catch(() => {})

    const running = clear.isByIds ? 'Deleting on the server…' : 'Clearing the events on the server…'

    offerUndo({
      ...texts,
      isByIds: clear.isByIds,
      send: async () => {
        await timeOfClick
        const result = await showWhile(running, request({ until: clear.until ?? undefined, leaving: false }))
        // The end comes as `events.cleared`, and the list is read again then.
        if (isStillRunning(result)) {
          showToast(LATER, 6000)
          return true
        }
        return isRequestOk(result)
      },
      // Without any bound a clear is not sent: it would take what came after
      // the click.
      leave: () => {
        const until = clear.until ?? (clear.isByIds ? undefined : clear.newest)
        if (until || isUnbounded) request({ until, leaving: true }).catch(() => {})
      },
      done: () => store.endClear(clear),
      giveBack: () => {
        store.undoClear(clear)
        onBack?.()
      },
      reload
    })
  }

  // `title`: of the type, for the line, «SMTP».
  const clear = (type?: EventType, title = '') => {
    const message = clearedText({
      what: title,
      everyProject: store.isMultipleProjects && !store.activeProjectKey,
      isNarrowed: store.isNarrowed,
      favoritesStay: store.lockedIds.length > 0
    })
    // Deleted a moment ago, and this would clear them too.
    const coversGathered = store.clears.some(
      ({ isByIds, ids, before, kind }) =>
        isByIds && [...before, ...(kind?.extra ?? [])].some((e) => ids.has(e.uuid) && (!type || e.type === type))
    )
    const pending = store.beginClear(type)
    startClear(pending, { message, failure: 'Could not clear the events', coversGathered }, (bounds) => {
      const options = { keepPinned: true, project: pending.project, ...bounds }
      return type ? deleteEventsByType(type, options) : deleteEventsAll(options)
    })
  }

  // Favorites are not deleted. False: nothing was.
  const remove = (ids: EventId[], { message, onBack }: RemoveOptions = {}): boolean => {
    const own = ids.filter((id) => !store.lockedIds.includes(id))
    if (!own.length) return false
    const pending = store.beginDelete(own)
    startClear(
      pending,
      {
        message: message ?? deletedText(own.length),
        failure: own.length === 1 ? 'Could not delete the event' : NOT_DELETED,
        gather: message ? undefined : { count: own.length, say: deletedText, refused: NOT_DELETED }
      },
      (bounds) => deleteEventsList(own, { keepPinned: true, project: pending.project, ...bounds }),
      onBack
    )
    return true
  }

  return { clear, remove }
}
