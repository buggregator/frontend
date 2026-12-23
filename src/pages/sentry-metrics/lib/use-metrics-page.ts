import { useMediaQuery } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import { onSentryEvent } from '@/entities/sentry'
import { useEventsStore } from '@/shared/stores'
import { filterItems, hasNarrowing, type MetricItem } from './catalog'
import { toRange, type MetricRange } from './metric-range'
import { useChartChoices } from './use-chart-choices'
import { provideMetricCharts } from './use-chart-viewer'
import { useMetricsCatalog } from './use-metrics-catalog'
import { useMetricsQuery } from './use-metrics-query'

export type PickedStep = { time: number; step: number }

// Beside the panel the wall keeps at least one full column.
const WIDE = '(min-width: 1200px)'

// What the Metrics page shows and when it asks the server: on opening, on a
// new period or project, and when new values come, unless paused.
export const useMetricsPage = () => {
  const { activeProjectKey, period } = storeToRefs(useEventsStore())
  const { state: query, search, setState, clearFilters } = useMetricsQuery()
  const catalog = useMetricsCatalog()
  const charts = provideMetricCharts()
  const choices = useChartChoices()
  const isWide = useMediaQuery(WIDE)

  const range = shallowRef<MetricRange>(null)
  // Up with new values, and with a new question: another period or project.
  const version = ref(0)
  const question = ref(0)
  const picked = ref<PickedStep | null>(null)

  const read = (changed: boolean) => {
    range.value = toRange(period.value)
    charts.reload(range.value, changed)
    if (changed) question.value++
    else version.value++
    return catalog.load(range.value, changed)
  }
  watch(
    [period, activeProjectKey],
    () => {
      picked.value = null
      read(true)
    },
    { immediate: true }
  )

  // ---- live ---------------------------------------------------------------------
  const paused = ref(false)
  let missed = false
  onSentryEvent(() => {
    if (paused.value) missed = true
    else read(false)
  }, ['metric'])
  const togglePause = () => {
    paused.value = !paused.value
    if (!paused.value && missed) {
      missed = false
      read(false)
    }
  }

  // ---- what is shown --------------------------------------------------------------
  const shown = computed(() => filterItems(catalog.items.value, query.value))
  const narrowed = computed(() => hasNarrowing(query.value))
  const openIndex = computed(() => shown.value.findIndex((m) => m.id === query.value.metric))
  // Also when a filter hides its card: a link must open what it names.
  // It stays while the list of another period is read.
  const openItem = computed<MetricItem | null>((previous) => {
    const { metric } = query.value
    const found = catalog.items.value.find((m) => m.id === metric)
    if (found) return found
    const isReading = catalog.state.value === 'loading'
    return isReading && metric && previous?.id === metric ? previous : null
  })

  const open = (id: string, step: PickedStep | null = null) => {
    picked.value = step
    setState({ metric: id })
  }
  const close = () => {
    picked.value = null
    setState({ metric: '' })
  }
  const openNext = (by: 1 | -1) => {
    const next = shown.value[openIndex.value + by]
    if (next) open(next.id)
  }

  return {
    catalog, choices, query, search, setState, clearFilters,
    range, version, question, picked, paused, togglePause, read,
    shown, narrowed, openItem, openIndex, open, close, openNext, isWide
  }
}
