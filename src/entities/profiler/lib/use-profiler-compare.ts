import { ref, computed } from 'vue'

const compareBase = ref<string | null>(null)
const compareTarget = ref<string | null>(null)

export const useProfilerCompare = () => {
  const isSelecting = computed(() => compareBase.value !== null && compareTarget.value === null)
  const isReady = computed(() => compareBase.value !== null && compareTarget.value !== null)

  const selectForCompare = (id: string) => {
    if (compareBase.value === null) {
      compareBase.value = id
    } else if (compareBase.value !== id) {
      compareTarget.value = id
    }
  }

  const reset = () => {
    compareBase.value = null
    compareTarget.value = null
  }

  // The same two the other way round.
  const swap = () => {
    ;[compareBase.value, compareTarget.value] = [compareTarget.value, compareBase.value]
  }

  // Keep this one, the other is picked again.
  const pickOther = (id = compareBase.value) => {
    compareBase.value = id
    compareTarget.value = null
  }

  return {
    compareBase,
    compareTarget,
    isSelecting,
    isReady,
    selectForCompare,
    swap,
    pickOther,
    reset,
  }
}
