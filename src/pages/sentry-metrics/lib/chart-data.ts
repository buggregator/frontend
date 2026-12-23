import type { SentryMetricChart, SentryMetricLine, SentryMetricStat } from '@/entities/sentry/types'
import type { ChartSeries, TimeChartData } from '@/shared/ui/time-chart'
import type { MetricItem } from './catalog'
import { isUpDown, type ChartChoice } from './chart-choice'

const isErrorValue = (label: string) => /^(error|fail|5(\d\d|xx)$)/i.test(label)

const PALETTE = 7

// A colour belongs to a value: values are taken in alphabetical order, not by
// size, so a line keeps its colour when another grows past it. Errors are
// always red, the rest of a long split is grey.
const seriesColors = (lines: SentryMetricLine[]) => {
  const plain = lines.filter((l) => !l.other && !isErrorValue(l.label)).map((l) => l.label).sort()
  return (line: SentryMetricLine) => {
    if (line.other) return 'var(--chart-other)'
    if (isErrorValue(line.label)) return 'var(--chart-error)'
    return `var(--chart-${(plain.indexOf(line.label) % PALETTE) + 1})`
  }
}

const hasValues = (points?: (number | null)[]) => !!points?.some((v) => v != null)

const SINGLE_LABEL: Partial<Record<SentryMetricStat, string>> = {
  increase: 'count',
  rate: 'per second',
  avg: 'average',
  max: 'highest'
}

const lineLabel = (line: SentryMetricLine, by: string, stat: SentryMetricStat) => {
  if (!by) return SINGLE_LABEL[stat] ?? stat
  if (line.other) return 'other'
  return line.label || 'not set'
}

// Errors stand on top of the bars, «other» above them.
const rank = (line: SentryMetricLine) => (line.other ? 2 : isErrorValue(line.label) ? 1 : 0)

const linesOf = (chart: SentryMetricChart, stat: SentryMetricStat): ChartSeries[] => {
  const color = seriesColors(chart.series)
  return [...chart.series]
    .sort((a, b) => rank(a) - rank(b))
    .map((line) => ({
      key: line.other ? 'other:' : `value:${line.label}`,
      label: lineLabel(line, chart.by, stat),
      color: chart.by ? color(line) : 'var(--chart-1)',
      points: line[stat] ?? []
    }))
}

// The statistic drawn for a choice. A histogram sent without buckets has no
// percentiles: its average is drawn instead.
export const drawnStat = (chart: SentryMetricChart, { show }: ChartChoice): SentryMetricStat => {
  if (show !== 'percentiles') return show
  return chart.series.some((l) => hasValues(l.p95)) ? 'p95' : 'avg'
}

// The server divides a step still filling by its whole length: the rate would
// always end in a drop. Kept when there is nothing else to show.
const withoutFilling = (chart: SentryMetricChart, series: ChartSeries[]) =>
  series.map((s) => {
    const full = s.points.slice(0, -1)
    return chart.partial && hasValues(full) ? { ...s, points: [...full, null] } : s
  })

const PERCENTILES = ['p99', 'p95', 'p50'] as const

const seriesOf = (chart: SentryMetricChart, stat: SentryMetricStat): ChartSeries[] => {
  if (stat === 'rate') return withoutFilling(chart, linesOf(chart, stat))
  if (stat !== 'p95' || chart.by) return linesOf(chart, stat)
  return PERCENTILES.map((p) => ({
    key: p,
    label: p,
    color: `var(--chart-${p})`,
    points: chart.series[0]?.[p] ?? []
  }))
}

const kindOf = (item: MetricItem, stat: SentryMetricStat): TimeChartData['kind'] => {
  if (stat === 'increase') return 'bar'
  return isUpDown(item) ? 'step' : 'line'
}

// The chart the server answered, as the choice wants it drawn.
export const toChartData = (
  item: MetricItem,
  chart: SentryMetricChart,
  choice: ChartChoice
): TimeChartData => {
  const stat = drawnStat(chart, choice)
  const single = chart.series.length === 1 ? chart.series[0] : undefined
  const withBand =
    item.type === 'gauge' && stat === 'avg' && !isUpDown(item) && hasValues(single?.min)
  return {
    kind: kindOf(item, stat),
    from: chart.from,
    step: chart.step,
    steps: chart.steps,
    partial: chart.partial,
    unit: stat === 'increase' && item.type === 'distribution' ? '' : item.unit,
    fromZero: item.type !== 'gauge' || isUpDown(item),
    series: seriesOf(chart, stat),
    ...(withBand && { band: { low: single?.min ?? [], high: single?.max ?? [] } }),
    restarts: chart.resets
  }
}

// Measurements with a trace, for the large chart of a distribution.
export const toMarkers = (chart: SentryMetricChart, stat: SentryMetricStat) =>
  stat === 'increase'
    ? []
    : chart.exemplars.map((e) => ({
        t: e.t,
        value: e.value,
        id: e.trace_id,
        label: `Trace ${e.trace_id.slice(0, 8)}`
      }))

export const isEmptyChart = (data: TimeChartData) => !data.series.some((s) => hasValues(s.points))
