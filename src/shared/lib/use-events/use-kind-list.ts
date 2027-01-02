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
    let fail = (error: string) => {
      if (store.kind) Object.assign(store.kind, isOlder ? { olderError: error } : { state: 'error', error })
    }
    try {
      const { startKindLoad, applyKindLoad, failKindLoad } = await import('./kind-load')
      const ask = startKindLoad(store, isOlder)
      if (!ask) return
      fail = (error) => failKindLoad(store, ask.seq, error)
      applyKindLoad(store, ask.seq, await getEventsOfKind(ask))
    } catch (e) {
      console.error(e)
      fail(describeLoadError(e))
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
    // Before «nothing here»: `ready` only when the server has said so.
    answer: computed(() => store.feedAnswer(type() ?? PAGE_TYPES.ALL_EVENT_TYPES)),
    hasOlder: computed(() => !!store.kind && !store.kind.isWhole && state.value.state === 'ready'),
    loadOlder: () => load(true)
  }
}
