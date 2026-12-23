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
  const ids = computed(() => filters().map((f) => f.id))
  let idsAtReset: string[] = []

  const reset = () => {
    if (!count.value) return
    const before: BarPatch = {
      search: search(),
      filters: Object.fromEntries(active.value.map((f) => [f.id, stateOf(f)]))
    }
    apply({ search: '', filters: Object.fromEntries(active.value.map((f) => [f.id, OFF])) })
    undo.value = before
    idsAtReset = ids.value
  }

  // The undo goes when the filters are back (below), so that its button keeps
  // its place and the focus until it is «Reset» again.
  const restore = () => {
    if (undo.value) apply(undo.value)
  }

  // Something is on again: what was reset is no longer «back».
  watch(count, (n, before) => {
    if (n > before) undo.value = null
  })
  // A filter of the undo gave its place to another: this is another page of
  // the same bar. One that only came later (its values were loading) is not.
  watch(ids, (now) => {
    const isGone = Object.keys(undo.value?.filters ?? {}).some((id) => !now.includes(id))
    if (isGone && now.some((id) => !idsAtReset.includes(id))) undo.value = null
  })

  return { active, count, undo, reset, restore }
}
