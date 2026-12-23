import { computed, reactive, shallowRef } from 'vue'
import { useSentryRequests } from '@/entities/sentry'
import type { SentryMetricChart } from '@/entities/sentry/types'
import { describeLoadError } from '@/shared/lib/io'
import type { ChartDomain } from '@/shared/ui/time-chart'
import type { MetricItem } from './catalog'
import { rangeParams, type MetricRange } from './metric-range'

export type ChartEntry = {
  chart: SentryMetricChart | null
  // Asked for and not answered; with a chart it stays on screen, dimmed when
  // the question changed (`stale`).
  loading: boolean
  stale: boolean
  error: string
}

// Names per request: one slow or failed answer holds up few charts.
const BATCH = 24
// Lines per chart; the server sums up the rest of a counter as «other».
const LINES = 7

type Watched = { item: MetricItem; split: string }

// The charts of the metrics on screen. A card says when it is seen (`show`)
// and gone (`hide`); what is asked in the same moment goes out together, one
// request per service and split. `reload` asks again for those on screen and
// marks the others as outdated, to be asked for when they are seen.
export const useMetricCharts = () => {
  const { getMetricCharts } = useSentryRequests()

  const entries = reactive(new Map<string, ChartEntry>())
  // How many parts of the page show the metric: its card, the panel.
  const viewers = new Map<string, number>()
  const watched = new Map<string, Watched>()
  const outdated = reactive(new Set<string>())
  const queue = new Set<string>()
  // The last request of each metric: an older answer is dropped.
  const requests = new Map<string, number>()
  const range = shallowRef<MetricRange>(null)
  let counter = 0
  let scheduled = false

  const send = async (batch: Watched[]) => {
    const request = ++counter
    for (const { item } of batch) requests.set(item.id, request)
    const { service } = batch[0].item
    const { split } = batch[0]
    const settle = (id: string, patch: Partial<ChartEntry>) => {
      const entry = entries.get(id)
      if (!entry || requests.get(id) !== request) return
      Object.assign(entry, { loading: false, ...patch })
    }
    try {
      const { metrics } = await getMetricCharts(
        [...new Set(batch.map((w) => w.item.name))],
        {
          ...rangeParams(range.value),
          limit: String(LINES),
          ...(service && { service }),
          ...(split && { by: split })
        }
      )
      for (const { item } of batch) {
        const chart = metrics.find(
          (m) =>
            m.name === item.name &&
            m.type === item.type &&
            m.unit === item.unit &&
            m.source === item.source
        )
        settle(item.id, { chart: chart ?? null, stale: false, error: '' })
      }
    } catch (e) {
      // `stale` stays: what is drawn still answers the question before.
      const error = describeLoadError(e)
      for (const { item } of batch) settle(item.id, { error })
    }
  }

  const flush = () => {
    scheduled = false
    const groups = new Map<string, Watched[]>()
    for (const id of queue) {
      const entry = watched.get(id)
      if (!entry) continue
      const key = JSON.stringify([entry.item.service, entry.split])
      groups.set(key, [...(groups.get(key) ?? []), entry])
    }
    queue.clear()
    for (const group of groups.values()) {
      for (let i = 0; i < group.length; i += BATCH) send(group.slice(i, i + BATCH))
    }
  }

  const ask = (id: string) => {
    outdated.delete(id)
    const entry = entries.get(id)
    if (entry) entry.loading = true
    else entries.set(id, { chart: null, loading: true, stale: false, error: '' })
    queue.add(id)
    if (scheduled) return
    scheduled = true
    // The cards of one screen are seen one after another within a moment.
    setTimeout(flush, 20)
  }

  const show = (item: MetricItem, split: string) => {
    viewers.set(item.id, (viewers.get(item.id) ?? 0) + 1)
    const known = watched.get(item.id)
    watched.set(item.id, { item, split })
    if (!entries.has(item.id) || outdated.has(item.id) || known?.split !== split) ask(item.id)
  }

  const hide = (id: string) => {
    const left = (viewers.get(id) ?? 1) - 1
    if (left > 0) viewers.set(id, left)
    else viewers.delete(id)
  }

  const setSplit = (item: MetricItem, split: string) => {
    if (watched.get(item.id)?.split === split) return
    watched.set(item.id, { item, split })
    const entry = entries.get(item.id)
    if (entry) entry.stale = true
    if (viewers.has(item.id)) ask(item.id)
    else outdated.add(item.id)
  }

  // changed: another period or project — what is drawn answers an old question.
  const reload = (next: MetricRange, changed: boolean) => {
    range.value = next
    for (const [id, entry] of entries) {
      if (changed) entry.stale = true
      if (viewers.has(id)) ask(id)
      else outdated.add(id)
    }
  }

  const retry = (id: string) => ask(id)

  // One time axis for the page: the period, widened to whole steps of the
  // charts, or where the data begins when the period has no start.
  const domain = computed<ChartDomain>(() => {
    let from = range.value?.from ?? Infinity
    let to = range.value?.to ?? 0
    for (const [id, { chart, stale }] of entries) {
      // Off the screen and not refreshed: its old start would stretch the axis.
      if (!chart || stale || outdated.has(id)) continue
      from = Math.min(from, chart.from)
      to = Math.max(to, chart.from + chart.steps * chart.step)
    }
    return from < to ? { from, to } : { from: to - 3600, to }
  })

  return { entries, domain, show, hide, setSplit, reload, retry }
}

export type MetricCharts = ReturnType<typeof useMetricCharts>
