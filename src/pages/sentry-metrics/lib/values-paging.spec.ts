import { beforeEach, expect, it, vi } from 'vitest'
import { metricItem } from '../mocks'
import { useMetricValues } from './use-metric-values'

const api = vi.hoisted(() => ({ getMetrics: vi.fn(), getTraces: vi.fn() }))
vi.mock('@/entities/sentry', () => ({ useSentryRequests: () => api }))

// A server that keeps receiving values: v<n>, the newest has the highest n.
let stored = 0
const newestFirst = () => Array.from({ length: stored }, (_, i) => `v${stored - 1 - i}`)
beforeEach(() => {
  stored = 200
  api.getMetrics.mockImplementation(async (p: Record<string, string>) => {
    const at = (Number(p.page) - 1) * 50
    return {
      data: newestFirst()
        .slice(at, at + 50)
        .map((id) => ({ id })),
      meta: { total: stored }
    }
  })
})

// Paused, period «All time»: nothing refreshes the list, the server goes on.
it('«Show older values» goes on when new values came while paused', async () => {
  const v = useMetricValues()
  await v.load(metricItem(), null)
  stored += 30
  await v.loadMore(metricItem(), null)
  const afterFirst = v.values.value.length
  await v.loadMore(metricItem(), null)
  expect(v.hasMore.value).toBe(true)
  expect(v.values.value.length).toBeGreaterThan(afterFirst)
})

// Live, nobody asked for older values: the list stays one page long.
it('a panel left open does not collect rows without end', async () => {
  const v = useMetricValues()
  await v.load(metricItem(), null)
  for (let i = 0; i < 100; i++) {
    stored += 10
    await v.load(metricItem(), null, { keep: true })
  }
  expect(v.values.value.length).toBeLessThanOrEqual(100)
})

// More than a page came: the list starts anew, and so does its paging.
it('after a new start older values follow without a hole', async () => {
  const v = useMetricValues()
  await v.load(metricItem(), null)
  await v.loadMore(metricItem(), null)
  stored += 80
  await v.load(metricItem(), null, { keep: true })
  expect(v.values.value).toHaveLength(50)
  await v.loadMore(metricItem(), null)
  expect(v.values.value.map((m) => m.id)).toEqual(newestFirst().slice(0, 100))
})

// The page asked for belongs to the list before: added, it would leave a hole.
it('an older page that comes after a new start is dropped', async () => {
  const v = useMetricValues()
  await v.load(metricItem(), null)
  const answer = await api.getMetrics({ page: '2' })
  let send = () => {}
  api.getMetrics.mockImplementationOnce(() => new Promise((done) => (send = () => done(answer))))
  const more = v.loadMore(metricItem(), null)
  stored += 80
  await v.load(metricItem(), null, { keep: true })
  send()
  await more
  expect(v.values.value.map((m) => m.id)).toEqual(newestFirst().slice(0, 50))
  await v.loadMore(metricItem(), null)
  expect(v.values.value.map((m) => m.id)).toEqual(newestFirst().slice(0, 100))
})

it('a failed older page is asked for again', async () => {
  const v = useMetricValues()
  await v.load(metricItem(), null)
  api.getMetrics.mockRejectedValueOnce(new Error('offline'))
  await v.loadMore(metricItem(), null)
  expect(v.error.value).toBeTruthy()
  await v.loadMore(metricItem(), null)
  expect(v.values.value.map((m) => m.id)).toEqual(newestFirst().slice(0, 100))
})

it('an older refresh that fails after a newer one shows no error', async () => {
  const v = useMetricValues()
  await v.load(metricItem(), null)
  let fail = () => {}
  api.getMetrics.mockImplementationOnce(
    () => new Promise((_, no) => (fail = () => no(new Error('offline'))))
  )
  const old = v.load(metricItem(), null, { keep: true })
  await v.load(metricItem(), null, { keep: true })
  fail()
  await old
  expect(v.error.value).toBe('')
})
