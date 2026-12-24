import { useEventsStore } from '../../stores'
import type { EventType } from '../../types'
import { isRequestOk } from '../io/request-result'
import { showToast } from '../toast'
import { useApiTransport } from '../use-api-transport'

// How long «Undo» is offered.
export const UNDO_MS = 8000

// Clears whose request has not left yet: they leave with the page.
const waiting = new Set<() => void>()
let isWatchingPage = false
const watchPage = () => {
  if (isWatchingPage) return
  isWatchingPage = true
  window.addEventListener('pagehide', () => [...waiting].forEach((leave) => leave()))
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

  // `message`: what the line says, «SMTP events cleared».
  return (message: string, type?: EventType) => {
    watchPage()
    const clear = store.beginClear(type)
    const timeOfClick = getServerTime().then((time) => {
      clear.until = time
    })
    // Read again in `send`; here only so that it is never «unhandled».
    timeOfClick.catch(() => {})

    const request = (leaving: boolean) => {
      const options = {
        keepPinned: true,
        project: clear.project,
        until: clear.until ?? (leaving ? clear.newest : undefined),
        leaving
      }
      return type ? deleteEventsByType(type, options) : deleteEventsAll(options)
    }

    const giveBack = () => {
      store.undoClear(clear)
      return reload()
    }

    const send = async () => {
      waiting.delete(leave)
      let ok = false
      try {
        await timeOfClick
        ok = isRequestOk(await request(false))
      } catch (e) {
        console.error(e)
      }
      if (ok) {
        store.endClear(clear)
        return
      }
      showToast('Could not clear the events', 4000)
      await giveBack()
    }

    // The page is closed or loaded anew: nobody is left to wait for an answer.
    const leave = () => {
      waiting.delete(leave)
      request(true).catch(() => {})
    }

    waiting.add(leave)
    showToast(message, UNDO_MS, {
      label: 'Undo',
      run: () => {
        waiting.delete(leave)
        giveBack()
      },
      // Already sent when the page was left.
      onGone: () => {
        if (waiting.has(leave)) send()
      }
    })
  }
}
