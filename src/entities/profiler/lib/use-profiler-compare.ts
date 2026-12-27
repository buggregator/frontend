import { computed, ref } from 'vue'
import type { LocationQuery } from 'vue-router'
import { RouteName } from '@/shared/types'

// The two compared profiles live in the address, so that a reload or a shared
// link opens the same comparison.
export const compareRoute = (base: string, compare: string) => ({
  name: RouteName.ProfilerCompare,
  query: { base, compare }
})

export const comparedIds = ({ base, compare }: LocationQuery) =>
  typeof base === 'string' && base && typeof compare === 'string' && compare ? { base, compare } : null

// The first of the two, while the other one is looked for in the list.
const compareBase = ref<string | null>(null)

export const useProfilerCompare = () => {
  const isSelecting = computed(() => compareBase.value !== null)

  const reset = () => {
    compareBase.value = null
  }

  const pickOther = (id: string) => {
    compareBase.value = id
  }

  // The first pick is kept; the second one answers with the page of both.
  const selectForCompare = (id: string) => {
    const base = compareBase.value
    if (base === null || base === id) {
      pickOther(id)
      return null
    }
    reset()
    return compareRoute(base, id)
  }

  return { compareBase, isSelecting, selectForCompare, pickOther, reset }
}
