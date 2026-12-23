import { computed, ref, watch } from 'vue'
import { OFF, isFilterOn, stateOf, type BarFilter, type BarPatch } from './types'

// «Reset N filters» and, until the next change, «Bring filters back».
export const useFilterReset = (
  filters: () => BarFilter[],
  search: () => string,
  apply: (patch: BarPatch) => void
) => {
  const undo = ref<BarPatch | null>(null)
  const active = computed(() => filters().filter(isFilterOn))
  const count = computed(() => active.value.length + (search().trim() ? 1 : 0))

  const reset = () => {
    if (!count.value) return
    const before: BarPatch = {
      search: search(),
      filters: Object.fromEntries(active.value.map((f) => [f.id, stateOf(f)]))
    }
    apply({ search: '', filters: Object.fromEntries(active.value.map((f) => [f.id, OFF])) })
    undo.value = before
  }

  const restore = () => {
    if (!undo.value) return
    apply(undo.value)
    undo.value = null
  }

  // Something is on again: what was reset is no longer «back».
  watch(count, (n, before) => {
    if (n > before) undo.value = null
  })

  return { count, undo, reset, restore }
}
