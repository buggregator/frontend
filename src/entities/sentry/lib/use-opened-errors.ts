import { useLocalStorage } from '@vueuse/core'
import { computed } from 'vue'
import { type EventId, LocalStorageKeys } from '@/shared/types'

// Which errors the person has opened, in this browser: one nobody opened yet is
// marked in the list. The oldest are forgotten, the feed holds 500 events.
const KEPT = 1000

const opened = useLocalStorage<EventId[]>(LocalStorageKeys.OpenedErrors, [])
const ids = computed(() => new Set(opened.value))

export const useOpenedErrors = () => ({
  isOpened: (id: EventId) => ids.value.has(id),
  markOpened: (id: EventId) => {
    if (!ids.value.has(id)) opened.value = [...opened.value, id].slice(-KEPT)
  }
})
