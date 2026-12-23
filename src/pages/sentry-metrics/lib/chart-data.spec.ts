import { describe, expect, it } from 'vitest'
import type { SentryMetricLine } from '@/entities/sentry/types'
import { metricChart, metricItem } from '../mocks'
import { defaultChoice } from './chart-choice'
import { isEmptyChart, toChartData } from './chart-data'

const line = (label: string, patch: Partial<SentryMetricLine> = {}): SentryMetricLine => ({
  label,
  other: false,
  increase: [1, 2, 3, 4, 5],
  ...patch
})
const colorsOf = (series: SentryMetricLine[]) => {
  const chart = metricChart({ by: 'status', series })
  const data = toChartData(metricItem(), chart, { show: 'increase', split: 'status' })
  return Object.fromEntries(data.series.map((s) => [s.label, s.color]))
}

describe('toChartData', () => {
  it('draws a counter as bars from zero', () => {
    const item = metricItem()
    expect(toChartData(item, metricChart(), defaultChoice(item))).toMatchObject({
      kind: 'bar',
      fromZero: true
    })
  })

  it('draws a gauge as a line with a band', () => {
    const item = metricItem({ type: 'gauge' })
    const series = [line('', { avg: [2, null], min: [1, null], max: [3, null] })]
    const data = toChartData(item, metricChart({ series }), defaultChoice(item))
    expect(data).toMatchObject({
      kind: 'line',
      fromZero: false,
      band: { low: [1, null], high: [3, null] }
    })
    expect(data.series[0].points).toEqual([2, null])
  })

  it('draws an up-down counter as steps from zero', () => {
    const item = metricItem({ type: 'gauge', temporality: 'cumulative' })
    const chart = metricChart({ series: [line('', { max: [3] })] })
    const data = toChartData(item, chart, defaultChoice(item))
    expect(data).toMatchObject({ kind: 'step', fromZero: true })
    expect(data.band).toBeUndefined()
  })

  it('draws three percentiles, or the average when there are none', () => {
    const item = metricItem({ type: 'distribution', unit: 'ms' })
    const full = metricChart({ series: [line('', { p50: [1], p95: [2], p99: [3], avg: [1] })] })
    const bare = metricChart({ series: [line('', { p95: [null], avg: [7] })] })
    const labels = (c: typeof full) =>
      toChartData(item, c, defaultChoice(item)).series.map((s) => s.label)
    expect(labels(full)).toEqual(['p99', 'p95', 'p50'])
    expect(labels(bare)).toEqual(['average'])
  })

  it('keeps the colour of a value when the order of the lines changes', () => {
    const lines = [line('paypal'), line('card'), line('error')]
    expect(colorsOf(lines)).toEqual(colorsOf([...lines].reverse()))
    expect(colorsOf(lines).error).toBe('var(--chart-error)')
  })

  it('leaves the filling step out of a rate, unless it is the only one', () => {
    const of = (rate: (number | null)[]) => {
      const chart = metricChart({ partial: true, series: [line('', { rate })] })
      return toChartData(metricItem(), chart, { show: 'rate', split: '' }).series[0].points
    }
    expect(of([1, 1, 0.1])).toEqual([1, 1, null])
    expect(of([null, null, 0.1])).toEqual([null, null, 0.1])
  })

  it('is empty when every value is missing, not when they are zero', () => {
    const item = metricItem()
    const of = (increase: (number | null)[]) =>
      isEmptyChart(
        toChartData(item, metricChart({ series: [line('', { increase })] }), defaultChoice(item))
      )
    expect(of([null, null])).toBe(true)
    expect(of([0, null])).toBe(false)
  })
})

describe('defaultChoice', () => {
  it('splits a counter by its first attribute with two to seven values', () => {
    const attributes = {
      host: ['one'],
      order: Array.from({ length: 30 }, (_, i) => `${i}`),
      status: ['ok', 'error']
    }
    expect(defaultChoice(metricItem({ attributes })).split).toBe('status')
    expect(defaultChoice(metricItem({ type: 'gauge', attributes })).split).toBe('')
  })
})
