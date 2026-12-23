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

// The rows loaded by hand stay below the newest. More than a page came since:
// the rows between are not known, the list starts anew.
const mergeNewest = (newest: SentryMetric[], rows: SentryMetric[]) => {
  const ids = new Set(newest.map((v) => v.id))
  const older = rows.filter((v) => !ids.has(v.id))
  return older.length < rows.length ? [...newest, ...older] : null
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
  const tracesLoading = ref(false)
  let lastTraces = 0
  // The question asked: a metric and a range. Answers to older ones are dropped.
  let question = 0
  let refresh = 0
  // Pages asked for, the first one included: the list grows no longer than that.
  let pages = 1
  let running = 0
  let runningFor = 0
  let failed: SentryTrace[] = []
  let slowest: SentryTrace[] = []

  const params = (item: MetricItem, range: MetricRange, at: number): Record<string, string> => ({
    name: item.name,
    type: item.type,
    source: item.source,
    ...(item.unit && { unit: item.unit }),
    ...(item.service && { service: item.service }),
    ...rangeParams(range),
    limit: String(PAGE),
    page: String(at)
  })

  // The two lists show as they come: the failed ones can take many seconds.
  // Those already found stay until their new answer.
  const loadTraces = async (item: MetricItem, range: MetricRange) => {
    const request = ++lastTraces
    const scope = {
      ...(item.service && { service: item.service }),
      ...rangeParams(range),
      limit: String(TRACES)
    }
    const show = () => (traces.value = pickTraces(failed, slowest))
    tracesLoading.value = true
    // Beside the values, not instead of them: a failed list is left out.
    await Promise.allSettled([
      getTraces({ ...scope, has_errors: '1', sort: 'duration' }).then(({ data }) => {
        if (request !== lastTraces) return
        failed = data
        show()
      }),
      getTraces({ ...scope, sort: 'duration' }).then(({ data, meta }) => {
        if (request !== lastTraces) return
        slowest = data
        tracesTotal.value = meta.total
        show()
      })
    ])
    if (request === lastTraces) tracesLoading.value = false
  }

  const read = async (asked: number, request: () => Promise<void>) => {
    running = asked === runningFor ? running + 1 : 1
    runningFor = asked
    loading.value = true
    try {
      await request()
      if (asked === question) error.value = ''
    } catch (e) {
      if (asked === question) error.value = describeLoadError(e)
    } finally {
      if (asked === question) loading.value = --running > 0
    }
  }

  // withTraces: for one step of the chart; over a long range they would not
  // say anything about it. keep: a refresh, the old rows stay until the answer.
  const load = async (
    item: MetricItem,
    range: MetricRange,
    { withTraces = false, keep = false } = {}
  ) => {
    const asked = keep ? question : ++question
    const turn = ++refresh
    if (!keep) {
      pages = 1
      values.value = []
      total.value = 0
      failed = []
      slowest = []
      traces.value = []
      tracesTotal.value = 0
      tracesLoading.value = false
      lastTraces++
    }
    // A refresh leaves a running search for traces alone, or it never ends.
    if (withTraces && !tracesLoading.value) loadTraces(item, range)
    await read(asked, async () => {
      const res = await getMetrics(params(item, range, 1)).catch((e) => {
        if (turn === refresh) throw e
      })
      if (!res || asked !== question || turn !== refresh) return
      const merged = mergeNewest(res.data, values.value)
      if (!merged) pages = 1
      values.value = merged?.slice(0, pages * PAGE) ?? res.data
      total.value = res.meta.total
    })
  }

  const loadMore = async (item: MetricItem, range: MetricRange) => {
    const asked = question
    await read(asked, async () => {
      const page = ++pages
      const res = await getMetrics(params(item, range, page)).catch((e) => {
        if (asked === question && pages === page) pages--
        throw e
      })
      // The list started anew meanwhile: this page would leave a hole in it.
      if (asked !== question || pages !== page) return
      const seen = new Set(values.value.map((v) => v.id))
      values.value = [...values.value, ...res.data.filter((v) => !seen.has(v.id))]
      total.value = res.meta.total
    })
  }

  const hasMore = computed(() => values.value.length < total.value)

  return { values, total, loading, error, traces, tracesTotal, tracesLoading, hasMore, load, loadMore }
}
