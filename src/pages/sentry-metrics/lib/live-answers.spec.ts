import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { metricChart, metricItem } from '../mocks'
import { toChartData } from './chart-data'
import { lineStats } from './chart-summary'
import { useMetricCharts } from './use-metric-charts'
import { useMetricValues } from './use-metric-values'
import { toValueRows } from './value-rows'

const api = vi.hoisted(() => ({ getMetricCharts: vi.fn(), getMetrics: vi.fn(), getTraces: vi.fn() }))
vi.mock('@/entities/sentry', () => ({ useSentryRequests: () => api }))

describe('charts: a failed answer to a new question', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())
  const settle = () => vi.advanceTimersByTimeAsync(30)

  it('period changed, request failed: the old chart stays marked as stale', async () => {
    const start = 1_800_000_000
    api.getMetricCharts.mockResolvedValue({ metrics: [metricChart({ name: 'a', from: start })] })
    const charts = useMetricCharts()
    const a = metricItem({ name: 'a' })
    charts.show(a, '')
    await settle()
    api.getMetricCharts.mockRejectedValue(new Error('offline'))
    charts.reload({ from: start + 86400, to: start + 90000 }, true)
    await settle()
    expect(charts.entries.get(a.id)?.error).toBeTruthy()
    expect(charts.entries.get(a.id)?.stale).toBe(true)
    expect(charts.domain.value.from).toBe(start + 86400)
  })

  it('split changed, request failed: the old chart stays marked as stale', async () => {
    api.getMetricCharts.mockResolvedValue({ metrics: [metricChart({ name: 'a' })] })
    const charts = useMetricCharts()
    const a = metricItem({ name: 'a' })
    charts.show(a, '')
    await settle()
    api.getMetricCharts.mockRejectedValue(new Error('offline'))
    charts.setSplit(a, 'status')
    await settle()
    expect(charts.entries.get(a.id)?.stale).toBe(true)
  })
})

describe('values under live updates', () => {
  const rows = (from: number, n: number) => Array.from({ length: n }, (_, i) => ({ id: `v${from + i}` }))

  it('older values loaded by hand survive a refresh', async () => {
    api.getMetrics.mockImplementation(async (p: Record<string, string>) => ({
      data: rows((Number(p.page) - 1) * 50, 50), meta: { total: 200 }
    }))
    const v = useMetricValues()
    await v.load(metricItem(), null)
    await v.loadMore(metricItem(), null)
    expect(v.values.value).toHaveLength(100)
    await v.load(metricItem(), null, { keep: true })
    expect(v.values.value.length).toBeGreaterThanOrEqual(100)
  })

  it('failed traces stay on screen while a refresh looks for them', async () => {
    api.getMetrics.mockResolvedValue({ data: [], meta: { total: 0 } })
    const slow: ((x: unknown) => void)[] = []
    const answer = (...ids: string[]) => ({ data: ids.map((trace_id) => ({ trace_id, error_count: trace_id === 'failed' ? 1 : 0 })), meta: { total: ids.length } })
    api.getTraces.mockImplementation((p: Record<string, string>) =>
      p.has_errors ? new Promise((r) => slow.push(r)) : Promise.resolve(answer('a', 'b')))
    const v = useMetricValues()
    const step = { from: 60, to: 120 }
    v.load(metricItem(), step, { withTraces: true })
    await flushPromises()
    slow[0](answer('failed'))
    await flushPromises()
    expect(v.traces.value.map((t) => t.trace_id)).toEqual(['failed', 'a', 'b'])
    v.load(metricItem(), step, { withTraces: true, keep: true })
    await flushPromises()
    expect(v.traces.value.map((t) => t.trace_id)).toContain('failed')
  })
})

describe('numbers', () => {
  it('Per second: the step still filling is not the last value', () => {
    const item = metricItem({ type: 'counter', unit: '' })
    const chart = metricChart({ partial: true, series: [{ label: '', other: false, rate: [1, 1, 1, 1, 0.1] }] })
    const data = toChartData(item, chart, { show: 'rate', split: '' })
    expect(lineStats(data.series[0], data, '/s')).toMatchObject({ last: '1/s', average: '1/s', lowest: '1/s' })
  })

  it('Change of a running total carries the unit', () => {
    const item = metricItem({ type: 'counter', unit: 'By', temporality: 'cumulative' })
    const value = (id: string, v: number, s: number) =>
      ({ id, value: v, unit: 'By', attributes: {}, metric_ts: `2026-12-23T12:00:0${s}Z` }) as never
    const out = toValueRows(item, [value('2', 3 * 1024 ** 2, 2), value('1', 1024 ** 2, 1)])
    expect(out[0]).toMatchObject({ value: '3 MB', change: '+2 MB' })
  })
})
