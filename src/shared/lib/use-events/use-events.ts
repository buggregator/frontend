import { storeToRefs } from "pinia";
import type { Ref } from "vue";
import {
  type TEventsCachedIdsMap,
  useEventsStore,
} from "../../stores";
import type {ServerEvent, NormalizedEvent, EventId, EventType, PageEventTypes} from '../../types';
import type { RpcReply } from "../io";
import { isRequestOk } from "../io/request-result";
import { useApiTransport } from "../use-api-transport";
import { showToast } from "../use-keyboard-nav";
import { normalizeUnknownEvent } from "./normalize-unknown-event";
import { type TUseEventsApi, useEventsApi } from "./use-events-api";


type TUseEvents = () => {
  normalizeUnknownEvent: (event: ServerEvent<unknown>) => NormalizedEvent<unknown>
  events: TUseEventsApi
  getItemsCount: Ref<(type?: EventType) => number>
  cachedEvents: {
    idsByType: Ref<TEventsCachedIdsMap>;
    stopUpdatesByType: (type: PageEventTypes) => void
    runUpdatesByType: (type: PageEventTypes) => void
  },
  // Events the server updates in place (frontend#416), by uuid: their key.
  replaceKeys: Ref<Record<EventId, string>>
  // The project's name by uuid, while every project is on screen.
  projectNames: Ref<Record<EventId, string>>
  lockedIds: {
    items: Ref<EventId[]>
    add: (id: EventId) => Promise<boolean>
    remove: (id: EventId) => Promise<boolean>
  },
  rayExecution: {
    continue: (contentName: string) => Promise<RpcReply>
    stop: (contentName: string) => Promise<RpcReply>
  }
}

export const useEvents: TUseEvents = () => {
  const eventsStore = useEventsStore();

  const {
    eventsCounts,
    cachedIds,
    lockedIds,
    replaceKeys,
    projectNames,
  } = storeToRefs(eventsStore)

  const {
    rayContinueExecution,
    rayStopExecution,
    pinEvent,
    unpinEvent,
  } = useApiTransport();

  // The pin shows at once and is taken back when the server refuses it.
  const sendPin = async (request: () => Promise<unknown>, failure: string) => {
    let result: unknown

    try {
      result = await request()
    } catch (e) {
      console.error(e)
    }

    const ok = isRequestOk(result)

    if (!ok) {
      showToast(failure, 4000)
    }

    return ok
  }

  const addPin = async (id: EventId) => {
    eventsStore.addLockedIds(id)

    const ok = await sendPin(() => pinEvent(id), 'Could not add the event to favorites')

    if (!ok) {
      eventsStore.removeLockedIds(id)
    }

    return ok
  }

  const removePin = async (id: EventId) => {
    eventsStore.removeLockedIds(id)

    const ok = await sendPin(() => unpinEvent(id), 'Could not remove the event from favorites')

    if (!ok) {
      eventsStore.addLockedIds(id)
    }

    return ok
  }

  return {
    normalizeUnknownEvent,
    events: useEventsApi(),
    getItemsCount: eventsCounts,
    cachedEvents: {
      idsByType: cachedIds as Ref<TEventsCachedIdsMap>,
      stopUpdatesByType: eventsStore.addCachedByType,
      runUpdatesByType: eventsStore.removeCachedByType,
    },
    replaceKeys,
    projectNames,
    lockedIds: {
      items: lockedIds,
      add: addPin,
      remove: removePin,
    },
    rayExecution: {
      continue: rayContinueExecution,
      stop: rayStopExecution,
    }
  }
}
