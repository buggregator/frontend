import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { metricChart, metricItem } from '../mocks'
import { useMetricCharts } from './use-metric-charts'

const { getMetricCharts } = vi.hoisted(() => ({ getMetricCharts: vi.fn() }))
vi.mock('@/entities/sentry', () => ({ useSentryRequests: () => ({ getMetricCharts }) }))

const answer = (from = 1_800_000_000) =>
  getMetricCharts.mockImplementation(async (names: string[]) => ({
    metrics: names.map((name) => metricChart({ name, from }))
  }))
const item = (name: string, service = 'checkout') => metricItem({ name, service })
const settle = () => vi.advanceTimersByTimeAsync(30)

describe('useMetricCharts', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    getMetricCharts.mockReset()
    answer()
  })
  afterEach(() => vi.useRealTimers())

  it('asks once for the cards of a service and split seen together', async () => {
    const charts = useMetricCharts()
    charts.show(item('a'), '')
    charts.show(item('b'), '')
    charts.show(item('c'), 'status')
    charts.show(item('d', 'payments'), '')
    await settle()
    expect(getMetricCharts.mock.calls.map(([names]) => names)).toEqual([['a', 'b'], ['c'], ['d']])
    expect(getMetricCharts.mock.calls[1][1]).toMatchObject({ by: 'status', service: 'checkout' })
  })

  it('sends 72 metrics in parts', async () => {
    const charts = useMetricCharts()
    for (let i = 0; i < 72; i++) charts.show(item(`m${i}`), '')
    await settle()
    expect(getMetricCharts.mock.calls.map(([names]) => names.length)).toEqual([24, 24, 24])
  })

  it('refreshes what is on screen and the rest when it is seen again', async () => {
    const charts = useMetricCharts()
    charts.show(item('a'), '')
    charts.show(item('b'), '')
    await settle()
    charts.hide(item('b').id)
    getMetricCharts.mockClear()

    charts.reload(null, false)
    await settle()
    expect(getMetricCharts.mock.calls.map(([names]) => names)).toEqual([['a']])

    charts.show(item('b'), '')
    await settle()
    expect(getMetricCharts.mock.calls[1][0]).toEqual(['b'])
  })

  it('drops an answer to an older question', async () => {
    const charts = useMetricCharts()
    const answers: ((v: unknown) => void)[] = []
    getMetricCharts.mockImplementation(() => new Promise((resolve) => answers.push(resolve)))
    charts.show(item('a'), '')
    await settle()
    charts.setSplit(item('a'), 'status')
    await settle()
    answers[1]({ metrics: [metricChart({ name: 'a', by: 'status' })] })
    await settle()
    answers[0]({ metrics: [metricChart({ name: 'a' })] })
    await settle()
    expect(charts.entries.get(item('a').id)?.chart?.by).toBe('status')
  })

  it('keeps the chart when a refresh fails and says why', async () => {
    const charts = useMetricCharts()
    charts.show(item('a'), '')
    await settle()
    getMetricCharts.mockRejectedValue(new Error('offline'))
    charts.reload(null, false)
    await settle()
    const entry = charts.entries.get(item('a').id)
    expect(entry?.chart).not.toBeNull()
    expect(entry?.error).toBeTruthy()
  })

  it('does not stretch the time axis by charts no longer refreshed', async () => {
    const charts = useMetricCharts()
    const start = 1_800_000_000
    charts.reload({ from: start, to: start + 300 }, true)
    charts.show(item('a'), '')
    charts.show(item('b'), '')
    await settle()
    charts.hide(item('b').id)

    answer(start + 3600)
    charts.reload({ from: start + 3600, to: start + 3900 }, false)
    await settle()
    expect(charts.domain.value).toEqual({ from: start + 3600, to: start + 3900 })
  })
})
