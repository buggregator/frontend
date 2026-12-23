import { useDebounceFn } from '@vueuse/core'
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  NO_FILTERS,
  parseLlmQuery,
  toLlmQuery,
  withoutLlmQuery,
  type LlmFilters
} from './llm-filters'

const same = (a: LlmFilters, b: LlmFilters) =>
  JSON.stringify(toLlmQuery(a)) === JSON.stringify(toLlmQuery(b))

// The filters of the list in its URL. They live in a ref of their own: «Clear» removes several in one tick,
// before the route has followed the first.
export const useLlmQuery = (searchDelay = 300) => {
  const route = useRoute()
  const router = useRouter()

  const filters = ref<LlmFilters>(parseLlmQuery(route.query))
  const search = ref(filters.value.q)

  const setFilters = (patch: Partial<LlmFilters>) => {
    const next = { ...filters.value, ...patch }
    if (same(next, filters.value)) return
    filters.value = next
    if (patch.q !== undefined) search.value = patch.q
    router.replace({ query: { ...withoutLlmQuery(route.query), ...toLlmQuery(next) } })
  }
  const clearFilters = () => setFilters(NO_FILTERS)

  watch(
    () => route.query,
    (query) => {
      const next = parseLlmQuery(query)
      if (same(next, filters.value)) return
      filters.value = next
      search.value = next.q
    }
  )

  const pushSearch = useDebounceFn(() => {
    const q = search.value.trim()
    if (q === filters.value.q) return
    const typed = search.value
    setFilters({ q })
    // Keep the space being typed.
    search.value = typed
  }, searchDelay)
  watch(search, pushSearch)

  return { filters, search, setFilters, clearFilters }
}
