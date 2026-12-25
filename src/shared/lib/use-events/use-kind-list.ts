import { computed, watch } from 'vue'
import { PAGE_TYPES } from '../../constants'
import { useEventsStore } from '../../stores'
import type { EventType, PageEventTypes } from '../../types'
import { describeLoadError } from '../io/request-result'
import { useApiTransport } from '../use-api-transport'

/**
 * The list of one kind, as long as the server has it:
 * among the newest of all kinds there may be few of it, or none. `type` gives
 * undefined, or «all types», for a page of every kind.
 */
export const useKindList = (type: () => PageEventTypes | undefined) => {
  const store = useEventsStore()
  const { getEventsOfKind } = useApiTransport()

  const load = async (isOlder: boolean) => {
    const ask = store.startKindLoad(isOlder)
    if (!ask) return
    try {
      store.applyKindLoad(ask.seq, await getEventsOfKind(ask))
    } catch (e) {
      console.error(e)
      store.failKindLoad(ask.seq, describeLoadError(e))
    }
  }

  watch(
    () => [type(), store.listLoads] as const,
    ([own, loads]) => {
      store.openKind(own === PAGE_TYPES.ALL_EVENT_TYPES ? undefined : (own as EventType | undefined))
      if (store.kind && store.kind.loadedFor !== loads) load(false)
    },
    { immediate: true }
  )
  // All that was here is deleted, the server has more.
  watch(
    () => store.kind?.state === 'ready' && !store.kind.isWhole && !store.kindEvents.length,
    (isEmpty) => isEmpty && load(false)
  )

  const isEveryKind = () => type() === undefined || type() === PAGE_TYPES.ALL_EVENT_TYPES
  // The load of what `items` shows.
  const state = computed(() => store.feedLoad(type() ?? PAGE_TYPES.ALL_EVENT_TYPES))

  return {
    items: computed(() => (isEveryKind() ? store.events : store.eventsOf(type() as string))),
    load: state,
    hasOlder: computed(() => !!store.kind && !store.kind.isWhole && state.value.state === 'ready'),
    loadOlder: () => load(true)
  }
}
