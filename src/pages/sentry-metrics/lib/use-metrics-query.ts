import { useDebounceFn } from '@vueuse/core'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter, type LocationQuery } from 'vue-router'
import type { MetricFilters } from './catalog'

export type MetricsView = 'charts' | 'values'
// `metric`: the id of the metric open in the side panel.
export type MetricsQuery = MetricFilters & { view: MetricsView; metric: string }

const KEYS = ['q', 'type', 'source', 'service', 'view', 'metric'] as const
const TYPES = ['counter', 'gauge', 'distribution']
const SOURCES = ['sentry', 'otel']

const one = (value: unknown) => (Array.isArray(value) ? value[0] : value)
const text = (value: unknown) => {
  const v = one(value)
  return typeof v === 'string' ? v : ''
}
const known = (value: unknown, values: string[]) =>
  values.includes(text(value)) ? text(value) : ''

export const parseMetricsQuery = (query: LocationQuery): MetricsQuery => ({
  q: text(query.q),
  type: known(query.type, TYPES),
  source: known(query.source, SOURCES),
  service: text(query.service),
  view: text(query.view) === 'values' ? 'values' : 'charts',
  metric: text(query.metric)
})

const toQuery = (state: MetricsQuery) =>
  Object.fromEntries(
    KEYS.filter((key) => state[key] && !(key === 'view' && state.view === 'charts')).map((key) => [
      key,
      state[key]
    ])
  )

// The page's filters, view and open metric in the URL (shareable, Back
// works). The search box reaches the URL after a pause in typing.
export const useMetricsQuery = (searchDelay = 300) => {
  const route = useRoute()
  const router = useRouter()

  const state = computed(() => parseMetricsQuery(route.query))

  const setState = (patch: Partial<MetricsQuery>) => {
    const next = { ...state.value, ...patch }
    if (KEYS.every((key) => next[key] === state.value[key])) return
    const rest = Object.fromEntries(
      Object.entries(route.query).filter(([key]) => !(KEYS as readonly string[]).includes(key))
    )
    const query = { ...rest, ...toQuery(next) }
    // Opening the panel is a step back can undo: on a phone it fills the screen.
    if (next.metric && !state.value.metric) router.push({ query })
    else router.replace({ query })
  }

  const search = ref(state.value.q)
  const pushSearch = useDebounceFn(() => setState({ q: search.value.trim() }), searchDelay)
  watch(search, () => {
    if (search.value.trim() !== state.value.q) pushSearch()
  })
  watch(
    () => state.value.q,
    (q) => {
      if (q !== search.value.trim()) search.value = q
    }
  )

  const clearFilters = () => {
    search.value = ''
    setState({ q: '', type: '', source: '', service: '' })
  }

  return { state, search, setState, clearFilters }
}
