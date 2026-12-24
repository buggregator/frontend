import { useEventsStore } from '../../stores'
import type { EventType } from '../../types'
import { isRequestOk } from '../io/request-result'
import { dropToast, showToast, showToastAfterAction } from '../toast'
import { useApiTransport } from '../use-api-transport'
import { waitingClears } from '../waiting-clears'
import { clearedText } from './cleared-text'

// How long «Undo» is offered.
export const UNDO_MS = 8000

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

// «Clear» without a question. The server cannot give events back, so they go
// from the screen at once and the request leaves when the «Undo» line does,
// bounded by the server's time of the click: what comes meanwhile stays.
// An older server knows no bound and deletes what came meanwhile too.
export const useClear = () => {
  const store = useEventsStore()
  const { deleteEventsAll, deleteEventsByType, getServerTime, getEventsAll } = useApiTransport()

  const reload = async () => {
    const load = store.startListLoad()
    try {
      store.applyListLoad(load, await getEventsAll())
    } catch (e) {
      console.error(e)
      store.failListLoad(load)
    }
  }

  // `title`: of the type, for the line, «SMTP».
  return (type?: EventType, title = '') => {
    watchPage(reload)
    const message = clearedText({
      what: title,
      everyProject: store.isMultipleProjects && !store.activeProjectKey,
      isNarrowed: store.isNarrowed,
      favoritesStay: store.lockedIds.length > 0
    })
    const clear = store.beginClear(type)
    // The server has no clock to ask: an old one, which knows no bound either.
    let isUnbounded = false
    const timeOfClick = getServerTime().then((time) => {
      clear.until = time
      isUnbounded = time === null
    })
    // Read again in `send`; here only so that it is never «unhandled».
    timeOfClick.catch(() => {})

    const request = (until: number | undefined, leaving: boolean) => {
      const options = { keepPinned: true, project: clear.project, until, leaving }
      return type ? deleteEventsByType(type, options) : deleteEventsAll(options)
    }

    const giveBack = () => {
      store.undoClear(clear)
      return reload()
    }

    const sendNow = async () => {
      let ok = false
      try {
        await timeOfClick
        ok = isRequestOk(await request(clear.until ?? undefined, false))
      } catch (e) {
        console.error(e)
      }
      waitingClears.delete(waiting)
      if (ok) {
        store.endClear(clear)
        return
      }
      showToastAfterAction('Could not clear the events', 4000)
      await giveBack()
    }

    let sent: Promise<void> | null = null
    const send = () => {
      if (!sent) {
        sent = sendNow()
        dropToast(undo)
      }
      return sent
    }

    // Nobody is left to wait for an answer. Without any bound it is not sent:
    // it would take what came after the click.
    const leave = () => {
      waitingClears.delete(waiting)
      if (sent) return
      dropToast(undo)
      store.endClear(clear)
      const until = clear.until ?? clear.newest
      if (until || isUnbounded) request(until, true).catch(() => {})
    }

    const waiting = { send, leave }
    const undo = {
      label: 'Undo',
      run: () => {
        waitingClears.delete(waiting)
        giveBack()
      },
      onGone: send
    }

    waitingClears.add(waiting)
    showToast(message, UNDO_MS, undo)
  }
}
