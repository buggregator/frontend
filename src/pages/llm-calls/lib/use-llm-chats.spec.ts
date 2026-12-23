import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import type { GenAIChat } from '@/entities/genai'
import { parseLlmQuery } from './llm-filters'
import { PAGE_SIZE, useLlmChats } from './use-llm-chats'

const list = vi.fn()
const stats = vi.fn()
vi.mock('@/entities/genai', async (original) => ({ ...(await original<object>()), useGenAIApi: () => ({ chats: list, stats }) }))

const call = (n: number, patch: object = {}) =>
  ({ id: `c${n}`, calls: 1, ...patch }) as GenAIChat
const page = (rows: GenAIChat[], total = rows.length) => ({ rows, total })
const ids = (rows: GenAIChat[]) => rows.map((c) => c.id)

// A server with the calls bottom..top, newest first.
const serve = (range: { top: number; bottom: number }) =>
  list.mockImplementation(async (_q: unknown, { page: p = 1, limit = 50 } = {}) => {
    const all = Array.from({ length: range.top - range.bottom + 1 }, (_, i) => call(range.top - i))
    return page(all.slice((p - 1) * limit, p * limit), all.length)
  })
const span = (top: number, bottom: number) =>
  Array.from({ length: top - bottom + 1 }, (_, i) => `c${top - i}`)

const setup = async (query = {}) => {
  const filters = ref(parseLlmQuery(query))
  const project = ref<string | undefined>()
  const api = effectScope().run(() => useLlmChats(filters, project))!
  await flushPromises()
  return { filters, project, ...api }
}

beforeEach(() => {
  list.mockReset().mockResolvedValue(page([call(2), call(1)]))
  stats.mockReset().mockResolvedValue({ total: { calls: 2 }, models: [] })
})

describe('useLlmChats', () => {
  it('loads the calls and their totals, again for new filters or another project', async () => {
    const { state, rows, totals, filters, project } = await setup()
    expect(state.value).toBe('ready')
    expect(ids(rows.value)).toEqual(['c2', 'c1'])
    expect(totals.value?.total.calls).toBe(2)
    filters.value = parseLlmQuery({ provider: 'openai' })
    await flushPromises()
    project.value = 'shop'
    await flushPromises()
    expect(list.mock.calls.map(([q]) => [q.provider, q.project])).toEqual([['', undefined], ['openai', undefined], ['openai', 'shop']])
  })

  it('an older answer that lands late is dropped', async () => {
    const { rows, filters } = await setup()
    let late!: (v: unknown) => void
    list.mockReturnValueOnce(new Promise((r) => (late = r)))
    filters.value = parseLlmQuery({ q: 'a' })
    await nextTick()
    list.mockResolvedValueOnce(page([call(9)]))
    filters.value = parseLlmQuery({ q: 'ab' })
    await flushPromises()
    late(page([call(5)]))
    await flushPromises()
    expect(ids(rows.value)).toEqual(['c9'])
  })

  it('says why it could not load; a failed total does not hide the calls', async () => {
    list.mockRejectedValueOnce(new Error('The server answered 500'))
    const failed = await setup()
    expect([failed.state.value, failed.error.value]).toEqual(['error', 'The server answered 500'])
    stats.mockRejectedValueOnce(new Error('x'))
    const { state, totals } = await setup()
    expect([state.value, totals.value]).toEqual(['ready', null])
  })

  it('nothing at all is the first run; nothing in this period or these filters is not', async () => {
    list.mockResolvedValue(page([]))
    expect((await setup()).state.value).toBe('empty')
    expect((await setup({ q: 'x' })).state.value).toBe('no-match')
    list.mockImplementation(async (q) => (q.window === 'all' ? page([call(1)]) : page([])))
    expect((await setup()).state.value).toBe('no-match')
  })

  it('live: new calls go on top, marked; a joined call is updated in place', async () => {
    const { rows, marks, refresh } = await setup()
    list.mockResolvedValue(page([call(3), call(2, { answer: 'later' }), call(1)]))
    await refresh(false)
    expect(ids(rows.value)).toEqual(['c3', 'c2', 'c1'])
    expect(rows.value[1].answer).toBe('later')
    expect(marks.value).toEqual({ c3: 'new' })
  })

  it('live: a chat that got calls moves to the top and says how many', async () => {
    const { rows, marks, refresh } = await setup()
    list.mockResolvedValue(page([call(1, { calls: 3 }), call(2)]))
    await refresh(false)
    expect(ids(rows.value)).toEqual(['c1', 'c2'])
    expect(marks.value).toEqual({ c1: '+2 calls' })
  })

  it('live: a chat that became a part of another one leaves', async () => {
    const { rows, refresh } = await setup()
    list.mockResolvedValue(page([call(3, { calls: 2 }), call(1)], 80))
    await refresh(false)
    expect(ids(rows.value)).toEqual(['c3', 'c1'])
  })

  it('back on a long list: as many rows as it had', async () => {
    serve({ top: 200, bottom: 1 })
    const filters = ref(parseLlmQuery({}))
    const { rows } = effectScope().run(() => useLlmChats(filters, ref(undefined), 100))!
    await flushPromises()
    expect(rows.value).toHaveLength(100)
  })

  it('live while reading further down: the new calls wait behind a button', async () => {
    const { rows, pendingCount, refresh, showPending } = await setup()
    list.mockResolvedValue(page([call(4), call(3), call(2), call(1)]))
    await refresh(true)
    expect(ids(rows.value)).toEqual(['c2', 'c1'])
    expect(pendingCount.value).toBe(2)
    showPending()
    expect(ids(rows.value)).toEqual(['c4', 'c3', 'c2', 'c1'])
    expect(pendingCount.value).toBe(0)
  })

  it('live on the empty page shows the first call', async () => {
    list.mockResolvedValue(page([]))
    const { state, rows, refresh } = await setup()
    list.mockResolvedValue(page([call(1)]))
    await refresh(false)
    expect([state.value, rows.value.length]).toEqual(['ready', 1])
  })

  it('a failed live refresh keeps what is on screen', async () => {
    const { state, rows, refresh } = await setup()
    list.mockRejectedValueOnce(new Error('x'))
    await refresh(false)
    expect([state.value, rows.value.length]).toEqual(['ready', 2])
  })

  // «Show more» until it is gone; bounded, so a button that does nothing fails.
  const loadAll = async ({ hasMore, loadMore }: Awaited<ReturnType<typeof setup>>) => {
    for (let i = 0; i < 6 && hasMore.value; i++) await loadMore()
    expect(hasMore.value).toBe(false)
  }

  it('older pages go below, and stay after a live refresh', async () => {
    const range = { top: PAGE_SIZE + 1, bottom: 1 }
    serve(range)
    const { rows, hasMore, loadMore, refresh } = await setup()
    expect(hasMore.value).toBe(true)
    await loadMore()
    expect(ids(rows.value)).toEqual(span(51, 1))
    expect(hasMore.value).toBe(false)
    range.top = 52
    await refresh(false)
    expect(ids(rows.value)).toEqual(span(52, 1))
  })

  it('live: calls that left the period or were deleted go', async () => {
    const range = { top: 10, bottom: 1 }
    serve(range)
    const { rows, total, refresh } = await setup({ window: '15m' })
    Object.assign(range, { top: 11, bottom: 8 })
    await refresh(false)
    expect(ids(rows.value)).toEqual(span(11, 8))
    expect(total.value).toBe(4)
  })

  it('live: with older pages loaded, calls that left the period go too', async () => {
    const range = { top: 100, bottom: 1 }
    serve(range)
    const { rows, loadMore, refresh } = await setup()
    await loadMore()
    Object.assign(range, { top: 101, bottom: 31 })
    await refresh(false)
    expect(ids(rows.value)).toEqual(span(101, 31))
  })

  it('live: every call is gone: says so instead of an empty table', async () => {
    const { state, rows, refresh } = await setup()
    list.mockResolvedValue(page([]))
    await refresh(false)
    expect([state.value, rows.value.length]).toEqual(['empty', 0])
  })

  it('reading further down after a Clear elsewhere: the old rows do not wait for a click', async () => {
    const range = { top: 5, bottom: 1 }
    serve(range)
    const { rows, pendingCount, refresh } = await setup()
    Object.assign(range, { top: 6, bottom: 6 })
    await refresh(true)
    expect([ids(rows.value), pendingCount.value]).toEqual([['c6'], 0])
  })

  it('more than a page arrives while reading: all are counted, none is skipped', async () => {
    const range = { top: 100, bottom: 1 }
    serve(range)
    const page = await setup()
    range.top = 160
    await page.refresh(true)
    expect(page.pendingCount.value).toBe(60)
    page.showPending()
    expect(ids(page.rows.value)).toEqual(span(160, 111))
    await loadAll(page)
    expect(ids(page.rows.value)).toEqual(span(160, 1))
    expect(page.total.value).toBe(160)
  })

  it('Show more while new calls wait: only older ones are added, to the last', async () => {
    const range = { top: 100, bottom: 1 }
    serve(range)
    const page = await setup()
    range.top = 160
    await page.refresh(true)
    await loadAll(page)
    expect(ids(page.rows.value)).toEqual(span(100, 1))
    page.showPending()
    await loadAll(page)
    expect(ids(page.rows.value)).toEqual(span(160, 1))
  })

  it('a slow server: notices during a refresh make one more, not a queue', async () => {
    const { refresh } = await setup()
    let land!: (v: unknown) => void
    list.mockClear()
    list.mockReturnValueOnce(new Promise((r) => (land = r)))
    refresh(false)
    refresh(false)
    refresh(false)
    expect(list).toHaveBeenCalledTimes(1)
    land(page([call(3)]))
    await flushPromises()
    expect(list).toHaveBeenCalledTimes(2)
  })
})
