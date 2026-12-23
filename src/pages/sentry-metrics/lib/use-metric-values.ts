import { computed, ref } from 'vue'
import { useSentryRequests } from '@/entities/sentry'
import type { SentryMetric, SentryTrace } from '@/entities/sentry/types'
import { describeLoadError } from '@/shared/lib/io'
import type { MetricItem } from './catalog'
import { rangeParams, type MetricRange } from './metric-range'

const PAGE = 50
const TRACES = 5

// Errors first, then the slowest.
const pickTraces = (failed: SentryTrace[], slowest: SentryTrace[]) => {
  const seen = new Set<string>()
  return [...failed, ...slowest]
    .filter((t) => !seen.has(t.trace_id) && !!seen.add(t.trace_id))
    .slice(0, TRACES)
}

// What stands behind a metric's chart in a range of time: the single values,
// newest first, and the traces its service took part in.
export const useMetricValues = () => {
  const { getMetrics, getTraces } = useSentryRequests()

  const values = ref<SentryMetric[]>([])
  const total = ref(0)
  const loading = ref(false)
  const error = ref('')
  const traces = ref<SentryTrace[]>([])
  const tracesTotal = ref(0)
  let last = 0
  let page = 1

  const params = (item: MetricItem, range: MetricRange, at: number): Record<string, string> => ({
    name: item.name,
    type: item.type,
    source: item.source,
    ...(item.service && { service: item.service }),
    ...rangeParams(range),
    limit: String(PAGE),
    page: String(at)
  })

  const loadTraces = async (item: MetricItem, range: MetricRange, request: number) => {
    const scope = {
      ...(item.service && { service: item.service }),
      ...rangeParams(range),
      limit: String(TRACES)
    }
    try {
      const [failed, slowest] = await Promise.all([
        getTraces({ ...scope, has_errors: '1', sort: 'duration' }),
        getTraces({ ...scope, sort: 'duration' })
      ])
      if (request !== last) return
      traces.value = pickTraces(failed.data, slowest.data)
      tracesTotal.value = slowest.meta.total
    } catch {
      // Beside the values, not instead of them: no traces, no section.
      if (request === last) traces.value = []
    }
  }

  // withTraces: for one step of the chart; over a long range they would not
  // say anything about it. keep: a refresh, the old rows stay until the answer.
  const load = async (
    item: MetricItem,
    range: MetricRange,
    { withTraces = false, keep = false } = {}
  ) => {
    const request = ++last
    page = 1
    loading.value = true
    if (!keep) {
      values.value = []
      traces.value = []
      total.value = 0
    }
    if (withTraces) loadTraces(item, range, request)
    try {
      const res = await getMetrics(params(item, range, 1))
      if (request !== last) return
      values.value = res.data
      total.value = res.meta.total
      error.value = ''
    } catch (e) {
      if (request === last) error.value = describeLoadError(e)
    } finally {
      if (request === last) loading.value = false
    }
  }

  const loadMore = async (item: MetricItem, range: MetricRange) => {
    const request = ++last
    loading.value = true
    try {
      const res = await getMetrics(params(item, range, page + 1))
      if (request !== last) return
      page++
      const seen = new Set(values.value.map((v) => v.id))
      values.value = [...values.value, ...res.data.filter((v) => !seen.has(v.id))]
      total.value = res.meta.total
      error.value = ''
    } catch (e) {
      if (request === last) error.value = describeLoadError(e)
    } finally {
      if (request === last) loading.value = false
    }
  }

  const hasMore = computed(() => values.value.length < total.value)

  return { values, total, loading, error, traces, tracesTotal, hasMore, load, loadMore }
}
