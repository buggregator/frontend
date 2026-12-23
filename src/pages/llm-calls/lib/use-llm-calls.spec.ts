import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import type { GenAICall } from '@/entities/genai'
import { parseLlmQuery } from './llm-filters'
import { PAGE_SIZE, useLlmCalls } from './use-llm-calls'

const list = vi.fn()
const stats = vi.fn()
vi.mock('@/entities/genai', () => ({ useGenAIApi: () => ({ list, stats }) }))

const call = (n: number, patch: object = {}) =>
  ({ id: `c${n}`, started_at: new Date(1e12 + n * 1000).toISOString(), ...patch }) as GenAICall
const page = (rows: GenAICall[], total = rows.length) => ({ rows, total })
const ids = (rows: GenAICall[]) => rows.map((c) => c.id)

const setup = async (query = {}) => {
  const filters = ref(parseLlmQuery(query))
  const project = ref<string | undefined>()
  const api = effectScope().run(() => useLlmCalls(filters, project))!
  await flushPromises()
  return { filters, project, ...api }
}

beforeEach(() => {
  list.mockReset().mockResolvedValue(page([call(2), call(1)]))
  stats.mockReset().mockResolvedValue({ total: { calls: 2 }, models: [] })
})

describe('useLlmCalls', () => {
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
    const { rows, newIds, refresh } = await setup()
    list.mockResolvedValue(page([call(3), call(2, { trace_id: 't' }), call(1)]))
    await refresh(false)
    expect(ids(rows.value)).toEqual(['c3', 'c2', 'c1'])
    expect(rows.value[1].trace_id).toBe('t')
    expect(newIds.value).toEqual(['c3'])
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

  it('older pages go below without repeats, and stay after a live refresh', async () => {
    const first = Array.from({ length: PAGE_SIZE }, (_, i) => call(200 - i))
    list.mockResolvedValue(page(first, PAGE_SIZE + 1))
    const { rows, hasMore, loadMore, refresh } = await setup()
    expect(hasMore.value).toBe(true)
    list.mockResolvedValueOnce(page([first.at(-1)!, call(1)], PAGE_SIZE + 1))
    await loadMore()
    expect(rows.value).toHaveLength(PAGE_SIZE + 1)
    expect(hasMore.value).toBe(false)
    await refresh(false)
    expect(rows.value.at(-1)!.id).toBe('c1')
  })
})
