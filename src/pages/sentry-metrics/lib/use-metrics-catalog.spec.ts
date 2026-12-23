import { beforeEach, expect, it, vi } from 'vitest'
import { metricName } from '../mocks'
import { useMetricsCatalog } from './use-metrics-catalog'

const { getMetricNames } = vi.hoisted(() => ({ getMetricNames: vi.fn() }))
vi.mock('@/entities/sentry', () => ({ useSentryRequests: () => ({ getMetricNames }) }))

const range = { from: 1, to: 2 }

beforeEach(() => {
  getMetricNames.mockReset()
})

it.each([
  ['quiet', [metricName()]],
  ['empty', []]
])('is %s by what is stored outside the period', async (state, all) => {
  getMetricNames.mockImplementation(async (params: Record<string, string>) => ({
    data: params.window === 'all' ? all : []
  }))
  const catalog = useMetricsCatalog()
  await catalog.load(range, true)
  expect(catalog.state.value).toBe(state)
})

it('keeps the list when a refresh fails', async () => {
  getMetricNames.mockResolvedValueOnce({ data: [metricName()] })
  const catalog = useMetricsCatalog()
  await catalog.load(range, true)
  getMetricNames.mockRejectedValueOnce(new Error('offline'))
  await catalog.load(range)
  expect(catalog.state.value).toBe('ready')
  expect(catalog.items.value).toHaveLength(1)
})
