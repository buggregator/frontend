import { useLocalStorage, useWindowSize } from '@vueuse/core'
import { computed } from 'vue'
import { LocalStorageKeys } from '@/shared/types'

const FIRST = 400
const MIN = 300

// The movable edge: one width for the list of events and for the own list of a
// page, so it does not jump from word to word of the menu.
export const useListEdge = () => {
  const { width: windowWidth } = useWindowSize()
  // Before the edge was moved: 400 px, 340 px in a narrow window.
  const first = computed(() => (windowWidth.value <= 1080 ? 340 : FIRST))
  const max = computed(() => Math.max(MIN, Math.min(620, windowWidth.value - 480)))
  const kept = useLocalStorage<number | null>(LocalStorageKeys.DeskListWidth, null, {
    serializer: { read: (v) => Number(v) || null, write: String }
  })
  const width = computed({
    get: () => Math.max(MIN, Math.min(max.value, kept.value ?? first.value)),
    set: (value) => (kept.value = value === first.value ? null : value)
  })
  return { width, min: MIN, max, first }
}
