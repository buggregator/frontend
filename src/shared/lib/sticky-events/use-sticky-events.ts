import { computed, readonly, ref } from 'vue'
import { useSettingsStore } from '../../stores/settings'
import { LocalStorageKeys, type EventId } from '../../types'
import { useEvents } from '../use-events'
import { showToast } from '../use-keyboard-nav'
import { fitToLimit, stickId, unstickId } from './sticky-list'

// Sticky lives only in this browser (frontend#415): no server state, no API
// call. Making an event sticky pins it through the pin API, so a Clear keeps it.

const read = (): EventId[] => {
  try {
    const list: unknown = JSON.parse(window.localStorage.getItem(LocalStorageKeys.StickyEvents) || '[]')
    return Array.isArray(list) ? list.filter((x): x is EventId => typeof x === 'string') : []
  } catch {
    return []
  }
}

const ids = ref<EventId[]>(read())

const save = (next: EventId[]) => {
  ids.value = next
  try {
    window.localStorage.setItem(LocalStorageKeys.StickyEvents, JSON.stringify(next))
  } catch {
    // storage full or blocked: sticky still works until reload
  }
}

// Tests start from storage again.
export const reloadStickyEvents = () => {
  ids.value = read()
}

export const useStickyEvents = () => {
  const { events, lockedIds } = useEvents()
  // read when needed: a card that only shows the state needs no store
  const limit = () => useSettingsStore().stickyLimit

  // Sticky ids whose events are in the feed now, in the order made sticky.
  const presentIds = computed(() => {
    const have = new Set(events.items.value.map((e) => e.uuid))
    return ids.value.filter((id) => have.has(id))
  })

  const isSticky = (id: EventId) => ids.value.includes(id)

  const pin = (id: EventId) => {
    if (!lockedIds.items.value.includes(id)) lockedIds.add(id)
  }

  // A person past the limit is refused with a notice.
  const stick = (id: EventId): boolean => {
    const max = limit()
    const result = stickId(ids.value, id, presentIds.value, max, 'person')
    if (result === 'full') {
      showToast(
        `${max} sticky ${max === 1 ? 'event is' : 'events are'} the limit. Unstick one first, or raise the limit in Settings.`,
        4000
      )
      return false
    }
    save(result.ids)
    pin(id)
    return true
  }

  // The server sent the event with is_sticky: past the limit the oldest goes.
  const stickFromServer = (id: EventId) => {
    const result = stickId(ids.value, id, presentIds.value, limit(), 'server')
    if (result === 'full') return
    save(result.ids)
    pin(id)
  }

  // The limit was lowered: the oldest go, their pins stay.
  const fitLimit = () => {
    const result = fitToLimit(ids.value, presentIds.value, limit())
    if (result.released.length) save(result.ids)
  }

  // The pin stays: the person removes it separately.
  const unstick = (id: EventId) => save(unstickId(ids.value, id))

  // true when the event is sticky afterwards
  const toggle = (id: EventId): boolean => {
    if (isSticky(id)) {
      unstick(id)
      return false
    }
    return stick(id)
  }

  return {
    stickyIds: readonly(ids),
    presentIds,
    isSticky,
    stick,
    stickFromServer,
    fitLimit,
    unstick,
    toggle,
  }
}
