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
        .map((id) => ({ id, metric_ts: id.slice(1).padStart(6, '0') })),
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
  expect(v.error.value).toBe('')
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

it('two refreshes fail, the older one last: the error stays', async () => {
  const v = useMetricValues()
  await v.load(metricItem(), null)
  const fail: (() => void)[] = []
  const failing = () => new Promise((_, no) => fail.push(() => no(new Error('offline'))))
  api.getMetrics.mockImplementationOnce(failing).mockImplementationOnce(failing)
  const old = v.load(metricItem(), null, { keep: true })
  const recent = v.load(metricItem(), null, { keep: true })
  fail[1]()
  await recent
  expect(v.error.value).toBeTruthy()
  fail[0]()
  await old
  expect(v.error.value).toBeTruthy()
})

it('paused with new values, loaded to the end: nothing more to show', async () => {
  const v = useMetricValues()
  await v.load(metricItem(), null)
  stored += 30
  for (let i = 0; i < 4; i++) {
    expect(v.hasMore.value).toBe(true)
    await v.loadMore(metricItem(), null)
  }
  expect(v.values.value.map((m) => m.id)).toEqual(newestFirst().slice(30))
  expect(v.hasMore.value).toBe(false)
})

it('the button stays while the last page is on its way, and after it failed', async () => {
  stored = 90
  const v = useMetricValues()
  await v.load(metricItem(), null)
  api.getMetrics.mockRejectedValueOnce(new Error('offline'))
  const more = v.loadMore(metricItem(), null)
  expect(v.hasMore.value).toBe(true)
  await more
  expect(v.hasMore.value).toBe(true)
  await v.loadMore(metricItem(), null)
  expect(v.hasMore.value).toBe(false)
})

// The next page by number holds only values newer than the list, or some.
it.each([50, 60, 100, 730])('paused while %i values came: only older ones follow', async (came) => {
  const v = useMetricValues()
  await v.load(metricItem(), null)
  stored += came
  api.getMetrics.mockClear()
  await v.loadMore(metricItem(), null)
  expect(api.getMetrics.mock.calls.length).toBeLessThanOrEqual(2)
  expect(v.values.value.length).toBeGreaterThan(50)
  for (let i = 0; i < 5 && v.hasMore.value; i++) await v.loadMore(metricItem(), null)
  expect(v.hasMore.value).toBe(false)
  expect(v.values.value.map((m) => m.id)).toEqual(newestFirst().slice(came))
})

// Another metric, or the same one after the server was cleared.
it.each([false, true])('a list read to its end starts anew (refresh: %s): older values again', async (keep) => {
  const v = useMetricValues()
  await v.load(metricItem(), null)
  while (v.values.value.length < 200) await v.loadMore(metricItem(), null)
  expect(v.hasMore.value).toBe(false)
  const others = Array.from({ length: 50 }, (_, i) => ({ id: `w${i}`, metric_ts: '9' }))
  api.getMetrics.mockResolvedValueOnce({ data: others, meta: { total: 90 } })
  await v.load(metricItem(), null, { keep })
  expect(v.values.value).toHaveLength(50)
  expect(v.hasMore.value).toBe(true)
})

it('an older page dropped after a new start leaves a newer error alone', async () => {
  const v = useMetricValues()
  await v.load(metricItem(), null)
  const answer = await api.getMetrics({ page: '2' })
  let send = () => {}
  api.getMetrics.mockImplementationOnce(() => new Promise((done) => (send = () => done(answer))))
  const more = v.loadMore(metricItem(), null)
  stored += 80
  await v.load(metricItem(), null, { keep: true })
  api.getMetrics.mockRejectedValueOnce(new Error('offline'))
  await v.load(metricItem(), null, { keep: true })
  send()
  await more
  expect(v.error.value).toBeTruthy()
})

it('older values of the same moment as the last one are shown', async () => {
  const answer = api.getMetrics.getMockImplementation()!
  api.getMetrics.mockImplementation(async (p: Record<string, string>) => {
    const { data, meta } = await answer(p)
    return { data: data.map((m: { id: string }) => ({ ...m, metric_ts: 'now' })), meta }
  })
  const v = useMetricValues()
  await v.load(metricItem(), null)
  await v.loadMore(metricItem(), null)
  expect(v.values.value.map((m) => m.id)).toEqual(newestFirst().slice(0, 100))
})

it('older values removed on the server: one question, nothing more to show', async () => {
  const v = useMetricValues()
  await v.load(metricItem(), null)
  stored = 50
  api.getMetrics.mockClear()
  await v.loadMore(metricItem(), null)
  expect(api.getMetrics).toHaveBeenCalledTimes(1)
  expect(v.hasMore.value).toBe(false)
  expect(v.error.value).toBe('')
})
