import { useDebounceFn } from '@vueuse/core'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router'

export type McpFilters = { q: string; state: '' | 'failed' | 'slow'; server: string }
export const NO_FILTERS: McpFilters = { q: '', state: '', server: '' }

const STATES = ['failed', 'slow']

// The filters of the list and the open call, in the address: a link shows the same.
export const useMcpQuery = (searchDelay = 300) => {
  const route = useRoute()
  const router = useRouter()

  const read = (key: string) => {
    const value = route.query[key]
    return typeof value === 'string' ? value : ''
  }
  const callId = computed(() => read('call'))
  // The open call is being made once more.
  const isRepeating = computed(() => !!callId.value && read('repeat') === '1')
  const filters = computed<McpFilters>(() => {
    const state = read('state')
    return { q: read('q'), server: read('server'), state: (STATES.includes(state) ? state : '') as McpFilters['state'] }
  })
  const isNarrowed = computed(() => Object.values(filters.value).some(Boolean))

  const withQuery = (patch: LocationQueryRaw) => ({
    query: Object.fromEntries(Object.entries({ ...route.query, ...patch }).filter(([, v]) => v))
  })
  // From one open call to another there is no step back between them.
  const linkTo = (id: string) => ({ ...withQuery({ call: id, repeat: '' }), replace: !!callId.value })
  const repeatLink = (id: string) => withQuery({ call: id, repeat: '1' })

  const search = ref(filters.value.q)
  const setFilters = (patch: Partial<McpFilters>) => {
    if (patch.q !== undefined) search.value = patch.q
    return router.replace(withQuery(patch))
  }
  watch(() => filters.value.q, (q) => {
    // The space being typed stays.
    if (search.value.trim() !== q) search.value = q
  })
  watch(search, useDebounceFn(() => {
    const q = search.value.trim()
    if (q !== filters.value.q) router.replace(withQuery({ q }))
  }, searchDelay))

  return {
    callId, isRepeating, filters, isNarrowed, search, setFilters, linkTo, repeatLink,
    closeCall: () => router.replace(withQuery({ call: '', repeat: '' }))
  }
}
