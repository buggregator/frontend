import { useDebounceFn } from '@vueuse/core'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { parseTracesQuery, sameTracesFilters, toTracesQuery, type TracesFilters } from './traces-filters'

// The Traces page's filters in the URL query (shareable, Back works). The
// route search box reaches the URL after a pause in typing.
export const useTracesQuery = (searchDelay = 300) => {
  const route = useRoute()
  const router = useRouter()

  const filters = computed<TracesFilters>(() => parseTracesQuery(route.query))

  const setFilters = (patch: Partial<TracesFilters>) => {
    const next = { ...filters.value, ...patch }
    if (sameTracesFilters(next, filters.value)) return Promise.resolve()
    const { source: _s, q: _q, slower: _d, service: _v, errors: _e, sort: _o, ...rest } = route.query
    return router.replace({ query: { ...rest, ...toTracesQuery(next) } })
  }

  const search = ref(filters.value.q)
  const pushSearch = useDebounceFn(() => setFilters({ q: search.value.trim() }), searchDelay)
  watch(search, () => {
    if (search.value.trim() !== filters.value.q) pushSearch()
  })
  watch(
    () => filters.value.q,
    (q) => {
      if (q !== search.value.trim()) search.value = q
    }
  )

  return { filters, search, setFilters }
}
