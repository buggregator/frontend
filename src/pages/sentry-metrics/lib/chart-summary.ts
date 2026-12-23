import type { SentryMetricChart, SentryMetricStat } from '@/entities/sentry/types'
import { formatValue, stepText, unitWord, type ChartSeries, type TimeChartData } from '@/shared/ui/time-chart'
import type { MetricItem } from './catalog'
import { isUpDown } from './chart-choice'

// The numbers beside a chart: the card's headline, the panel's facts and the
// table of its lines.

const MINUTE = 60
const HOUR = 3600
const DAY = 86400

const plural = (n: number, word: string) => (n === 1 ? word : `${n} ${word}s`)

// «minute», «10 minutes»: goes after «in the last».
export const stepName = (step: number) => {
  if (step >= DAY) return plural(Math.round(step / DAY), 'day')
  if (step >= HOUR) return plural(Math.round(step / HOUR), 'hour')
  if (step >= MINUTE) return plural(Math.round(step / MINUTE), 'minute')
  return plural(step, 'second')
}

const known = (points: (number | null)[] = []) => points.filter((v): v is number => v != null)
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
const lowestOf = (values: number[]) => values.reduce((a, b) => Math.min(a, b))
const highestOf = (values: number[]) => values.reduce((a, b) => Math.max(a, b))

const sumAt = (chart: SentryMetricChart, stat: SentryMetricStat, i: number) => {
  const values = known(chart.series.map((l) => l[stat]?.[i] ?? null))
  return values.length ? sum(values) : null
}

// The newest full step with a value; the one still filling only when there is
// no other.
const latest = (chart: SentryMetricChart, valueAt: (i: number) => number | null) => {
  const last = chart.steps - 1
  for (let i = chart.partial ? last - 1 : last; i >= 0; i--) {
    const value = valueAt(i)
    if (value != null) return { i, value }
  }
  const value = last >= 0 ? valueAt(last) : null
  return value == null ? null : { i: last, value }
}

export type Headline = { value: string; caption: string }

// Up to this many steps ago the value is «the last minute»; older ones say when.
const FRESH = 2

export const headline = (item: MetricItem, chart: SentryMetricChart): Headline => {
  // Split lines have no common average or percentile: the biggest one speaks.
  const line = chart.series[0]
  const stat: SentryMetricStat =
    item.type === 'counter' ? 'increase'
      : item.type === 'gauge' ? (isUpDown(item) ? 'max' : 'avg')
        : known(line?.p95).length ? 'p95' : 'avg'
  const found = latest(chart, (i) =>
    stat === 'increase' ? sumAt(chart, stat, i) : (line?.[stat]?.[i] ?? null)
  )
  if (!found) return { value: '—', caption: '' }

  const { i, value } = found
  const fresh = i >= chart.steps - 1 - FRESH
  const when = fresh
    ? `last ${stepName(chart.step)}`
    : stepText(chart.from + i * chart.step, chart.step)
  const word = unitWord(item.unit, value)
  const what = {
    increase: `${word} ${fresh ? 'in the ' : ''}`,
    max: `${word} highest, `,
    avg: `${word} average, `,
    p95: 'p95, '
  }[stat as 'increase' | 'max' | 'avg' | 'p95']
  return {
    // Percentiles of a histogram are estimated from its buckets.
    value: `${stat === 'p95' && item.source === 'otel' ? '≈ ' : ''}${formatValue(value, item.unit)}`,
    caption: `${what}${when}`.trim()
  }
}

export type Fact = { value: string; label: string }

const counterFacts = (item: MetricItem, chart: SentryMetricChart): Fact[] => {
  const total = sum(chart.series.flatMap((l) => known(l.increase)))
  // Steps nothing came in do not count: the app may have been off.
  const steps = Array.from({ length: chart.steps }, (_, i) => sumAt(chart, 'increase', i))
  const active = known(steps).length * (chart.step / MINUTE)
  return [
    { value: formatValue(total, item.unit), label: 'in this period' },
    { value: active ? formatValue(total / active, item.unit) : '—', label: 'per minute on average' }
  ]
}

const gaugeFacts = (item: MetricItem, chart: SentryMetricChart): Fact[] => {
  const averages = chart.series.flatMap((l) => known(l.avg))
  const lows = chart.series.flatMap((l) => known(l.min))
  const highs = chart.series.flatMap((l) => known(l.max))
  if (!averages.length || !lows.length || !highs.length) return []
  const format = (v: number) => formatValue(v, item.unit)
  return [
    { value: format(sum(averages) / averages.length), label: 'average' },
    { value: format(lowestOf(lows)), label: 'lowest' },
    { value: format(highestOf(highs)), label: 'highest' }
  ]
}

export const facts = (item: MetricItem, chart: SentryMetricChart): Fact[] => {
  if (item.type === 'counter') return counterFacts(item, chart)
  if (item.type === 'gauge') return gaugeFacts(item, chart)
  const { value, caption } = headline(item, chart)
  const count = sum(chart.series.flatMap((l) => known(l.increase)))
  return [
    { value, label: caption },
    { value: formatValue(count), label: 'measurements in this period' }
  ]
}

export type LineStats = {
  key: string
  label: string
  color: string
  last: string
  average: string
  lowest: string
  highest: string
}

export const lineStats = (series: ChartSeries, data: TimeChartData, suffix = ''): LineStats => {
  // A step still filling would look like a drop.
  const full = data.partial && data.kind === 'bar' ? series.points.slice(0, -1) : series.points
  const values = known(full)
  const text = (v: number | undefined) =>
    v == null ? '—' : `${formatValue(v, data.unit)}${suffix}`
  const some = values.length > 0
  return {
    key: series.key,
    label: series.label,
    color: series.color,
    last: text(values[values.length - 1]),
    average: text(some ? sum(values) / values.length : undefined),
    lowest: text(some ? lowestOf(values) : undefined),
    highest: text(some ? highestOf(values) : undefined)
  }
}
