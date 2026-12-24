import { flushPromises } from '@vue/test-utils'
import { beforeEach, expect, it, vi } from 'vitest'
import { metricItem } from '../mocks'
import { useMetricValues } from './use-metric-values'

const { getMetrics, getTraces } = vi.hoisted(() => ({ getMetrics: vi.fn(), getTraces: vi.fn() }))
vi.mock('@/entities/sentry', () => ({ useSentryRequests: () => ({ getMetrics, getTraces }) }))

const step = { from: 60, to: 120 }
const answer = (...ids: string[]) => ({
  data: ids.map((trace_id) => ({ trace_id })),
  meta: { total: ids.length }
})
let slow: ((value: unknown) => void)[]

beforeEach(() => {
  slow = []
  getMetrics.mockReset().mockResolvedValue({ data: [], meta: { total: 0 } })
  // The list of failed traces takes its time.
  getTraces.mockReset().mockImplementation((params: Record<string, string>) =>
    params.has_errors ? new Promise((resolve) => slow.push(resolve)) : Promise.resolve(answer('a', 'b'))
  )
})

const ids = (values: ReturnType<typeof useMetricValues>) =>
  values.traces.value.map((t) => t.trace_id)

it('shows the slowest traces before the failed ones are found', async () => {
  const values = useMetricValues()
  values.load(metricItem(), step, { withTraces: true })
  await flushPromises()
  expect(ids(values)).toEqual(['a', 'b'])
  expect(values.tracesLoading.value).toBe(true)

  slow[0](answer('failed', 'b'))
  await flushPromises()
  expect(ids(values)).toEqual(['failed', 'b', 'a'])
  expect(values.tracesLoading.value).toBe(false)
})

it('does not lose or repeat a slow answer when new values come', async () => {
  const values = useMetricValues()
  values.load(metricItem(), step, { withTraces: true })
  await flushPromises()
  values.load(metricItem(), step, { withTraces: true, keep: true })
  await flushPromises()
  expect(getTraces).toHaveBeenCalledTimes(2)

  slow[0](answer('failed'))
  await flushPromises()
  expect(ids(values)[0]).toBe('failed')
})

it('traces that could not be read are not «none»', async () => {
  getTraces.mockRejectedValue(new Error('offline'))
  const values = useMetricValues()
  values.load(metricItem(), step, { withTraces: true })
  await flushPromises()
  expect(values.tracesError.value).toContain('offline')
  expect(values.tracesTotal.value).toBeNull()

  // Another step asks anew.
  getTraces.mockResolvedValue(answer('a'))
  values.load(metricItem(), step, { withTraces: true })
  expect(values.tracesError.value).toBe('')
  await flushPromises()
  expect(values.tracesTotal.value).toBe(1)
})

it('drops the traces of a step that is no longer picked', async () => {
  const values = useMetricValues()
  values.load(metricItem(), step, { withTraces: true })
  await flushPromises()
  values.load(metricItem(), step)
  slow[0](answer('failed'))
  await flushPromises()
  expect(ids(values)).toEqual([])
  expect(values.tracesLoading.value).toBe(false)
})

it('keeps an older page that was loading when new values came', async () => {
  const rows = (from: number, n: number) =>
    Array.from({ length: n }, (_, i) => ({ id: `v${from + i}` }))
  const page = (from: number) => ({ data: rows(from, 50), meta: { total: 200 } })
  getMetrics.mockResolvedValueOnce(page(100))
  const values = useMetricValues()
  await values.load(metricItem(), null)

  let older: (value: unknown) => void = () => {}
  getMetrics.mockImplementationOnce(() => new Promise((resolve) => (older = resolve)))
  values.loadMore(metricItem(), null)
  getMetrics.mockResolvedValueOnce(page(98))
  await values.load(metricItem(), null, { keep: true })
  older(page(150))
  await flushPromises()
  expect(values.values.value.map((v) => v.id)).toEqual(rows(98, 102).map((v) => v.id))
  expect(values.loading.value).toBe(false)
})
