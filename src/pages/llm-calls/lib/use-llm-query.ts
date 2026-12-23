import { useDebounceFn } from '@vueuse/core'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  NO_FILTERS,
  parseLlmQuery,
  toLlmQuery,
  withoutLlmQuery,
  type LlmFilters
} from './llm-filters'

export const CALL_TABS = ['conversation', 'tools', 'request', 'run'] as const
export type CallTab = (typeof CALL_TABS)[number]

const same = (a: LlmFilters, b: LlmFilters) =>
  JSON.stringify(toLlmQuery(a)) === JSON.stringify(toLlmQuery(b))

// The page's view in the URL: the filters, the open call and its tab. The
// filters live in a ref of their own: «Clear» removes several in one tick,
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

  // ---- the open call
  const callId = computed(() => (typeof route.query.call === 'string' ? route.query.call : ''))
  const tab = computed<CallTab>(
    () => CALL_TABS.find((t) => t === route.query.tab) ?? 'conversation'
  )
  const withCall = (id: string, nextTab: CallTab) => {
    const { call: _c, tab: _t, ...rest } = route.query
    return {
      query: {
        ...rest,
        ...(id ? { call: id } : {}),
        ...(id && nextTab !== 'conversation' ? { tab: nextTab } : {})
      }
    }
  }
  // Opening is a step Back undoes; going through calls and closing are not.
  const openCall = (id: string) =>
    id && !callId.value
      ? router.push(withCall(id, 'conversation'))
      : router.replace(withCall(id, tab.value))
  const setTab = (next: CallTab) => router.replace(withCall(callId.value, next))

  return { filters, search, setFilters, clearFilters, callId, tab, openCall, setTab }
}
