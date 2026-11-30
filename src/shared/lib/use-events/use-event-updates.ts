import { type Ref, onScopeDispose } from 'vue'
import { useEventsStore } from '../../stores'
import type { EventId, ServerEvent } from '../../types'

// Updates come in bursts (a Ray dump in parts, a state report every few seconds).
const SETTLE_MS = 250

// Calls `onUpdate` when the live stream brings the event `id` again: the server
// updated it in place (frontend#416 replace key, Ray follow-ups). One call per
// burst. Stops with the calling component or scope.
export const useEventUpdates = (id: Ref<EventId>, onUpdate: () => void) => {
  let timer: ReturnType<typeof setTimeout> | undefined

  const stopWatching = useEventsStore().$onAction(({ name, args }) => {
    if (name !== 'addList') return
    if (!(args[0] as ServerEvent<unknown>[]).some((e) => e.uuid === id.value)) return
    clearTimeout(timer)
    timer = setTimeout(onUpdate, SETTLE_MS)
  })

  onScopeDispose(() => {
    stopWatching()
    clearTimeout(timer)
  })
}
