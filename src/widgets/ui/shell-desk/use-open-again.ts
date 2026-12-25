import { useEventsStore, type PendingClear } from '@/shared/stores/events'
import type { EventId } from '@/shared/types'

type Options<T> = {
  // The event in the detail and where it stands; nothing while none is open.
  opened: () => { id: string; at: T } | undefined
  open: (id: string, at: T) => void
}

/**
 * «Undo» opens what came back: the event that was open when it was deleted,
 * though another one has taken its place since.
 */
export const useOpenAgain = <T>({ opened, open }: Options<T>) => {
  const store = useEventsStore()
  const closed = new WeakMap<PendingClear, { id: string; at: T }>()
  store.$onAction(({ name, args, after }) => {
    if (name === 'beginDelete' || name === 'beginClear') {
      const was = opened()
      after((clear) => {
        const pending = clear as PendingClear
        if (was && pending.ids.has(was.id as never)) closed.set(pending, was)
      })
    } else if (name === 'undoClear') {
      const [clear] = args as [PendingClear]
      const was = closed.get(clear)
      after(() => {
        // Not there: another project or filter is on screen by now.
        if (was && store.has(was.id as EventId)) open(was.id, was.at)
      })
    }
  })
}
