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

// The rows of a page that go below the list. While paused new values push the
// pages down: a page may repeat rows, or hold values newer than the list.
const olderThan = (rows: SentryMetric[], page: SentryMetric[]) => {
  const ids = new Set(rows.map((v) => v.id))
  const last = rows[rows.length - 1]
  return page.filter((v) => !ids.has(v.id) && !(last && v.metric_ts > last.metric_ts))
}

type Answer = { data: SentryMetric[]; meta: { total: number } }

// Finds the page that goes on where the list ends. New values push that end to
// a later page; values that came late with older times do not, so the jump by
// the growth of the total may go too far, and the search looks back. `get`
// gives null when the list started anew: there is nothing to add to then.
const findOlder = async (
  first: number,
  list: () => { rows: SentryMetric[]; total: number },
  get: (page: number) => Promise<Answer | null>
) => {
  let page = first
  // The end of the list is past `before`, and not past `far`. `after` is what
  // the page `far` held, while its rows are still there.
  let before = first - 1
  let far: { page: number; total: number } | null = null
  let after: { older: SentryMetric[]; total: number; page: number } | null = null
  let res = await get(page)
  while (res) {
    const { rows, total } = list()
    const found = { older: olderThan(rows, res.data), total: res.meta.total, page }
    if (found.older.length === res.data.length) far = after = found
    else if (found.older.length || res.data.length < PAGE) return found
    else {
      before = page
      // More came since that page was read: its rows have moved, by no more than that.
      if (far && far.total !== found.total) {
        const moved = Math.ceil((found.total - far.total) / PAGE)
        far = { page: far.page + moved, total: found.total }
        after = null
      }
    }
    if (after && after.page <= before + 1) return after
    const next = far
      ? Math.floor((before + far.page) / 2)
      : first + Math.floor((found.total - total) / PAGE)
    page = Math.max(before + 1, next)
    res = await get(page)
  }
  return null
}

const pageParams = (item: MetricItem, range: MetricRange, page: number): Record<string, string> => ({
  name: item.name,
  type: item.type,
  source: item.source,
  ...(item.unit && { unit: item.unit }),
  ...(item.service && { service: item.service }),
  ...rangeParams(range),
  limit: String(PAGE),
  page: String(page)
})

const traceParams = (item: MetricItem, range: MetricRange): Record<string, string> => ({
  ...(item.service && { service: item.service }),
  ...rangeParams(range),
  limit: String(TRACES)
})

// What stands behind a metric's chart in a range of time: the single values,
// newest first, and the traces its service took part in.
export const useMetricValues = () => {
  const { getMetrics, getTraces } = useSentryRequests()

  const values = ref<SentryMetric[]>([])
  const total = ref(0)
  const loading = ref(false)
  const error = ref('')
  const traces = ref<SentryTrace[]>([])
  // null: not known yet, or it could not be asked.
  const tracesTotal = ref<number | null>(null)
  const tracesError = ref('')
  const tracesLoading = ref(false)
  let lastTraces = 0
  // The question asked: a metric and a range. Answers to older ones are dropped.
  let question = 0
  let refresh = 0
  // Pages asked for, the first one included: the list grows no longer than that.
  let pages = 1
  // Pages that came. Not the rows on screen: new values are counted in the
  // total, but come to the list only with a refresh.
  const pagesRead = ref(1)
  let running = 0
  let runningFor = 0
  let failed: SentryTrace[] = []
  let slowest: SentryTrace[] = []

  // The two lists show as they come: the failed ones can take many seconds.
  // Those already found stay until their new answer.
  const loadTraces = async (item: MetricItem, range: MetricRange) => {
    const request = ++lastTraces
    const scope = traceParams(item, range)
    const show = () => (traces.value = pickTraces(failed, slowest))
    tracesLoading.value = true
    // One of the two lists is better than none: what came is shown, and what
    // did not is said.
    const answers = await Promise.allSettled([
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
    if (request !== lastTraces) return
    const lost = answers.find((a) => a.status === 'rejected')
    tracesError.value = lost ? describeLoadError(lost.reason) : ''
    tracesLoading.value = false
  }

  // The request tells whether its answer counted: an outdated one says nothing
  // about an error on screen.
  const read = async (asked: number, request: () => Promise<boolean>) => {
    running = asked === runningFor ? running + 1 : 1
    runningFor = asked
    loading.value = true
    try {
      const counted = await request()
      if (counted) error.value = ''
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
      tracesTotal.value = null
      tracesError.value = ''
      tracesLoading.value = false
      lastTraces++
    }
    // A refresh leaves a running search for traces alone, or it never ends.
    if (withTraces && !tracesLoading.value) loadTraces(item, range)
    await read(asked, async () => {
      const res = await getMetrics(pageParams(item, range, 1)).catch((e) => {
        if (turn === refresh) throw e
      })
      if (!res || asked !== question || turn !== refresh) return false
      const merged = mergeNewest(res.data, values.value)
      if (!merged) pages = pagesRead.value = 1
      values.value = merged?.slice(0, pages * PAGE) ?? res.data
      total.value = res.meta.total
      return true
    })
  }

  const loadMore = async (item: MetricItem, range: MetricRange) => {
    const asked = question
    const before = pages
    let asking = before
    // The list started anew meanwhile: this page would leave a hole in it.
    const stands = () => asked === question && pages === asking
    const get = async (page: number) => {
      if (!stands()) return null
      pages = asking = page
      const res = await getMetrics(pageParams(item, range, page)).catch((e) => {
        if (stands()) pages = before
        throw e
      })
      return stands() ? res : null
    }
    await read(asked, async () => {
      const list = () => ({ rows: values.value, total: total.value })
      const found = await findOlder(before + 1, list, get)
      // Asked again: a refresh may have answered in the same moment.
      if (!found || !stands()) return false
      values.value = [...values.value, ...found.older]
      total.value = found.total
      // Not always the page asked for last: the search may end a step before it.
      pages = pagesRead.value = found.page
      return true
    })
  }

  const hasMore = computed(() => pagesRead.value * PAGE < total.value)

  return {
    values, total, loading, error, traces, tracesTotal, tracesError, tracesLoading, hasMore, load, loadMore
  }
}
