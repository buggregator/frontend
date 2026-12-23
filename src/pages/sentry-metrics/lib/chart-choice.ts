import type { SegmentedOption } from '@/shared/ui'
import type { MetricItem } from './catalog'

export const METRIC_TYPE_LABELS: Record<string, string> = {
  counter: 'Counter',
  gauge: 'Gauge',
  distribution: 'Distribution'
}

// What a metric's chart shows, and the attribute it is split by.
export type ChartShow = 'increase' | 'rate' | 'avg' | 'max' | 'percentiles'
export type ChartChoice = { show: ChartShow; split: string }

// An up-down counter (requests in flight): a gauge with a temporality.
export const isUpDown = (item: MetricItem) => item.type === 'gauge' && !!item.temporality

const SHOWS: Record<string, ChartShow[]> = {
  counter: ['increase', 'rate'],
  gauge: ['avg', 'max'],
  distribution: ['percentiles', 'avg', 'increase']
}

const LABELS: Record<ChartShow, string> = {
  increase: 'Count',
  rate: 'Per second',
  avg: 'Average',
  max: 'Highest',
  percentiles: 'Percentiles'
}

export const showOptions = (item: MetricItem): SegmentedOption<ChartShow>[] =>
  (SHOWS[item.type] ?? SHOWS.gauge).map((value) => ({ value, label: LABELS[value] }))

export const splitKeys = (item: MetricItem) => Object.keys(item.attributes).sort()

// A counter opens split by its first attribute with a few values: ok and
// error read better apart. More values than lines would hide some of them.
const FEW = 7

export const defaultChoice = (item: MetricItem): ChartChoice => ({
  show: item.type === 'counter' ? 'increase' : item.type === 'gauge'
    ? (isUpDown(item) ? 'max' : 'avg')
    : 'percentiles',
  split: item.type === 'counter'
    ? (splitKeys(item).find((key) => {
        const values = item.attributes[key].length
        return values > 1 && values <= FEW
      }) ?? '')
    : ''
})
