import { useEventsStore } from '../../stores'
import type { ServerEvent } from '../../types'
import { saysSticky } from './sticky-list'
import { useStickyEvents } from './use-sticky-events'

// A new event the server sent with is_sticky goes on top as soon as it
// arrives, and is pinned (frontend#415). Watches the live stream's addList;
// a list load does not re-stick an event the person unstuck. Call once, in
// the app's setup: it stops with that component.
export const useStickyFromServer = () => {
  const store = useEventsStore()
  const sticky = useStickyEvents()

  store.$onAction(({ name, args, after }) => {
    if (name !== 'addList') return
    const known = new Set(store.events.map(({ uuid }) => uuid))
    after(() => {
      const shown = new Set(store.events.map(({ uuid }) => uuid))
      ;(args[0] as ServerEvent<unknown>[])
        .filter((e) => !known.has(e.uuid) && shown.has(e.uuid) && saysSticky(e))
        .forEach((e) => sticky.stickFromServer(e.uuid))
    })
  })
}
