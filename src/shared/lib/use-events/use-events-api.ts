import { storeToRefs } from "pinia";
import type { Ref } from 'vue';
import { useEventsStore } from "../../stores";
import type { EventId, EventType, ServerEvent } from '../../types';
import { describeLoadError } from '../io/request-result';
import { useApiTransport } from '../use-api-transport'
import { useClear } from './use-clear';


export type TUseEventsApi = {
  items: Ref<ServerEvent<unknown>[]>
  getItem: (id: EventId) => Promise<ServerEvent<unknown> | null>
  getAll: () => Promise<void>
  // Every event but the pinned ones, or those of one type; «Undo» is offered.
  // `title`: of the type, for the notice.
  clear: (type?: EventType, title?: string) => void
  // «Undo» is offered; favorites stay. False: nothing was deleted.
  removeList: ReturnType<typeof useClear>['remove']
}

export const useEventsApi = (): TUseEventsApi => {
  const eventsStore = useEventsStore();

  const {
    events,
  } = storeToRefs(eventsStore)

  const {
    getEventsAll,
    getEvent,
  } = useApiTransport();

  const { clear, remove } = useClear()

  // Only the newest reply lands, for the project and period it was asked
  // for, merged with what changed here meanwhile (see eventsStore). The
  // sequence is the store's, shared by every page and the live stream.
  const getAll = async () => {
    const load = eventsStore.startListLoad()
    eventsStore.setListState('loading')

    try {
      if (eventsStore.applyListLoad(load, await getEventsAll())) {
        eventsStore.setListState('ready')
      }
    } catch (e) {
      console.error(e)
      if (eventsStore.failListLoad(load)) {
        eventsStore.setListState('error', describeLoadError(e))
      }
    }
  }

  return {
    items: events,
    getItem: getEvent,
    getAll,
    clear,
    removeList: remove,
  }
}
