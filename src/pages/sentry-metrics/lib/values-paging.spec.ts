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

it('an older page that comes together with a new start is dropped', async () => {
  const v = useMetricValues()
  await v.load(metricItem(), null)
  const older = await api.getMetrics({ page: '2' })
  stored += 80
  const newest = await api.getMetrics({ page: '1' })
  const send: (() => void)[] = []
  for (const answer of [older, newest])
    api.getMetrics.mockImplementationOnce(() => new Promise((done) => send.push(() => done(answer))))
  const more = v.loadMore(metricItem(), null)
  const refresh = v.load(metricItem(), null, { keep: true })
  send.forEach((answer) => answer())
  await Promise.all([more, refresh])
  expect(v.values.value.map((m) => m.id)).toEqual(newestFirst().slice(0, 50))
})

it('a new start ends the search for the end of the list', async () => {
  const v = useMetricValues()
  await v.load(metricItem(), null)
  stored += 100
  const [newer, far] = [await api.getMetrics({ page: '2' }), await api.getMetrics({ page: '4' })]
  let send = () => {}
  api.getMetrics
    .mockResolvedValueOnce(newer)
    .mockImplementationOnce(() => new Promise((done) => (send = () => done(far))))
  const more = v.loadMore(metricItem(), null)
  await vi.waitFor(() => expect(api.getMetrics.mock.lastCall?.[0].page).toBe('4'))
  await v.load(metricItem(), null, { keep: true })
  api.getMetrics.mockClear()
  send()
  await more
  expect(api.getMetrics).not.toHaveBeenCalled()
  expect(v.values.value.map((m) => m.id)).toEqual(newestFirst().slice(0, 50))
})

// The far page went past the end of the list: the search has one more page to ask.
it.each([true, false])('a search and a new start answered together: no hole (search first: %s)', async (first) => {
  const v = useMetricValues()
  await v.load(metricItem(), null)
  stored += 100
  const [newer, far] = [await api.getMetrics({ page: '2' }), await api.getMetrics({ page: '4' })]
  const newest = await api.getMetrics({ page: '1' })
  const send: (() => void)[] = []
  const held = (answer: unknown) => () => new Promise((done) => send.push(() => done(answer)))
  api.getMetrics.mockResolvedValueOnce(newer).mockImplementationOnce(held(far))
  const more = v.loadMore(metricItem(), null)
  await vi.waitFor(() => expect(send).toHaveLength(1))
  api.getMetrics.mockImplementationOnce(held(newest))
  const refresh = v.load(metricItem(), null, { keep: true })
  if (!first) send.reverse()
  send.forEach((answer) => answer())
  await Promise.all([more, refresh])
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
// 100: the list ends exactly with a page, one more question makes sure of it.
it.each([
  [50, 2],
  [60, 2],
  [100, 3],
  [730, 2]
])('paused while %i values came: only older ones follow', async (came, questions) => {
  const v = useMetricValues()
  await v.load(metricItem(), null)
  stored += came
  api.getMetrics.mockClear()
  await v.loadMore(metricItem(), null)
  expect(api.getMetrics.mock.calls.length).toBeLessThanOrEqual(questions)
  expect(v.values.value.length).toBeGreaterThan(50)
  for (let i = 0; i < 5 && v.hasMore.value; i++) {
    api.getMetrics.mockClear()
    await v.loadMore(metricItem(), null)
    expect(api.getMetrics).toHaveBeenCalledTimes(1)
  }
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

// A server that also receives values late, with older times.
const lateServer = (count: number) => {
  let rows = Array.from({ length: count }, (_, i) => ({ id: `s${i}`, metric_ts: time(1000 + i * 10) }))
  const byTime = (a: { metric_ts: string }, b: { metric_ts: string }) =>
    b.metric_ts.localeCompare(a.metric_ts)
  api.getMetrics.mockImplementation(async (p: Record<string, string>) => {
    const at = (Number(p.page) - 1) * 50
    return { data: rows.slice(at, at + 50), meta: { total: rows.length } }
  })
  rows.sort(byTime)
  return {
    add: (times: number[]) => {
      const late = times.map((t, i) => ({ id: `n${rows.length + i}`, metric_ts: time(t) }))
      rows = [...late, ...rows].sort(byTime)
    },
    olderThan: (end: string) => rows.filter((r) => r.metric_ts < end).map((r) => r.id)
  }
}
const time = (t: number) => String(t).padStart(9, '0')
const times = (count: number, from: number, step: number) =>
  Array.from({ length: count }, (_, i) => from + i * step + 1)

// 300 values at 1000..3990, the first page ends at 3500. The jump by the growth
// of the total goes past the end of the list by as many as came below it.
it.each([
  ['around the end', times(200, 2500, 7.5)],
  ['one below the end', [...times(99, 4000, 1), 2001]],
  ['many below, a page above', [...times(60, 4000, 1), ...times(900, 1000, 2)]]
])('paused, late values %s: every older one is shown', async (_, late) => {
  const server = lateServer(300)
  const v = useMetricValues()
  await v.load(metricItem(), null)
  server.add(late)
  api.getMetrics.mockClear()
  await v.loadMore(metricItem(), null)
  // 19 pages to look through: by halves, not one by one.
  expect(api.getMetrics.mock.calls.length).toBeLessThanOrEqual(6)
  for (let i = 0; i < 40 && v.hasMore.value; i++) {
    api.getMetrics.mockClear()
    await v.loadMore(metricItem(), null)
    expect(api.getMetrics).toHaveBeenCalledTimes(1)
  }
  expect(v.hasMore.value).toBe(false)
  expect(v.values.value.slice(50).map((m) => m.id)).toEqual(server.olderThan(time(3500)))
})

// The answers of one search are of different moments: the end of the list moves on.
it.each([1, 2, 3, 4])('new values come while the end is looked for (answer %i): no hole', async (at) => {
  const server = lateServer(300)
  const v = useMetricValues()
  await v.load(metricItem(), null)
  server.add(times(200, 2500, 7.5))
  const answer = api.getMetrics.getMockImplementation()!
  let asked = 0
  api.getMetrics.mockImplementation(async (p: Record<string, string>) => {
    const res = await answer(p)
    if (++asked === at) server.add(times(70, 5000, 1))
    return res
  })
  for (let i = 0; i < 40 && v.hasMore.value; i++) await v.loadMore(metricItem(), null)
  expect(v.values.value.slice(50).map((m) => m.id)).toEqual(server.olderThan(time(3500)))
})

// Each answer finds the total changed: what is known of the far pages is moved, not dropped.
it('values keep coming during the search: one click stays a few requests', async () => {
  const server = lateServer(300)
  const v = useMetricValues()
  await v.load(metricItem(), null)
  server.add([...times(100, 4000, 1), ...times(2400, 1000, 1)])
  const answer = api.getMetrics.getMockImplementation()!
  let now = 10000
  api.getMetrics.mockImplementation(async (p: Record<string, string>) => {
    const res = await answer(p)
    server.add(times(7, (now += 7), 1))
    return res
  })
  api.getMetrics.mockClear()
  await v.loadMore(metricItem(), null)
  expect(api.getMetrics.mock.calls.length).toBeLessThanOrEqual(10)
  const shown = v.values.value.slice(50).map((m) => m.id)
  expect(shown.length).toBeGreaterThan(0)
  expect(shown).toEqual(server.olderThan(time(3500)).slice(0, shown.length))
})

// The far page was read before they came: its rows are not where they were.
it.each([
  ['many', 60, 200, 70],
  ['exactly a page', 100, 100, 50]
])('new values come once after the far pages were read (%s): no hole, the search ends', async (_, newer, late, came) => {
  const server = lateServer(300)
  const v = useMetricValues()
  await v.load(metricItem(), null)
  server.add([...times(newer, 4000, 1), ...times(late, 1000, 1)])
  const answer = api.getMetrics.getMockImplementation()!
  let asked = 0
  api.getMetrics.mockImplementation(async (p: Record<string, string>) => {
    if (++asked > 20) throw new Error('The search does not end')
    const res = await answer(p)
    if (asked === 3) server.add(times(came, 5000, 1))
    return res
  })
  await v.loadMore(metricItem(), null)
  expect(v.error.value).toBe('')
  const shown = v.values.value.slice(50).map((m) => m.id)
  expect(shown.length).toBeGreaterThan(0)
  expect(shown).toEqual(server.olderThan(time(3500)).slice(0, shown.length))
})
