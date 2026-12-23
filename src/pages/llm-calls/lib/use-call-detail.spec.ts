import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import { GenAILoadError } from '@/entities/genai'
import { useCallDetail } from './use-call-detail'

const detail = vi.fn()
const list = vi.fn()
const getTraceDetail = vi.fn()
vi.mock('@/entities/genai', async (original) => ({
  ...(await original<object>()),
  useGenAIApi: () => ({ detail, list })
}))
vi.mock('@/entities/sentry/lib', () => ({ useSentryRequests: () => ({ getTraceDetail }) }))

const at = new Date(1e12).toISOString()
// Of a chat of its own.
const call = (id: string, patch: object = {}) => ({ id, chat_id: id, trace_id: '', conversation_id: '', started_at: at, duration_ms: 10, ttft_ms: null, cost_usd: null, ...patch })
const trace = { transaction: { start_ts: at }, spans: [{ span_id: 's', op: 'gen_ai.execute_tool', description: 'execute_tool x', start_offset_ms: 1, duration_ms: 2 }] }

const setup = async (id = 'a') => {
  const callId = ref(id)
  const api = effectScope().run(() => useCallDetail(callId))!
  await flushPromises()
  return { callId, ...api }
}

beforeEach(() => {
  detail.mockReset().mockImplementation(async (id: string) => call(id))
  list.mockReset().mockResolvedValue({ rows: [], total: 0 })
  getTraceDetail.mockReset().mockResolvedValue(trace)
})

describe('useCallDetail', () => {
  it('loads the open call, and nothing when none is open', async () => {
    const { detail: open, callId, state } = await setup('')
    expect(detail).not.toHaveBeenCalled()
    callId.value = 'b'
    await flushPromises()
    expect([open.value?.id, state.value]).toEqual(['b', 'ready'])
  })

  it('a call of no trace has no run', async () => {
    const { run } = await setup()
    expect(run.value).toBeNull()
    expect(list).not.toHaveBeenCalled()
  })

  it('the trace holds only calls of this chat: no run, they are beside it', async () => {
    detail.mockResolvedValue(call('a', { trace_id: 't1' }))
    list.mockResolvedValue({ rows: [call('a'), call('b', { chat_id: 'a' })], total: 2 })
    expect((await setup()).run.value).toBeNull()
  })

  it('a run is every call of the trace, whatever the filters, with the tools of its spans', async () => {
    detail.mockResolvedValue(call('a', { trace_id: 't1' }))
    list.mockResolvedValue({ rows: [call('a', { trace_id: 't1' }), call('b', { trace_id: 't1' })], total: 2 })
    const { run } = await setup()
    expect(list).toHaveBeenCalledWith({ window: 'all', trace_id: 't1' }, { limit: 500 })
    expect(run.value?.steps.map((s) => s.kind)).toEqual(['call', 'call', 'tool'])
  })

  it('no such trace on the server: the calls without tools', async () => {
    detail.mockResolvedValue(call('a', { trace_id: 't1' }))
    list.mockResolvedValue({ rows: [call('a'), call('b')], total: 2 })
    getTraceDetail.mockRejectedValue(new Error('404'))
    const { run } = await setup()
    expect(run.value?.steps).toHaveLength(2)
  })

  it('a failure is said, and Retry loads again', async () => {
    detail.mockRejectedValueOnce(new Error('The server answered 404'))
    const { state, error, reload } = await setup()
    expect([state.value, error.value]).toEqual(['error', 'The server answered 404'])
    await reload()
    expect(state.value).toBe('ready')
  })

  it('an earlier call that lands late does not replace the open one', async () => {
    let late!: (v: unknown) => void
    detail.mockReturnValueOnce(new Promise((r) => (late = r)))
    const { callId, detail: open } = await setup('slow')
    callId.value = 'b'
    await flushPromises()
    late(call('slow'))
    await flushPromises()
    expect(open.value?.id).toBe('b')
  })

  it('live: the run and the call follow without a loading state', async () => {
    const inRun = (id: string) => call(id, { trace_id: 't1' })
    detail.mockImplementation(async (id: string) => inRun(id))
    list.mockResolvedValue({ rows: [inRun('a'), inRun('b')], total: 2 })
    const { state, run, detail: open, refresh } = await setup()
    list.mockResolvedValue({ rows: [inRun('a'), inRun('b'), inRun('c')], total: 3 })
    detail.mockImplementation(async (id: string) => ({ ...inRun(id), event_uuid: 'dump' }))
    refresh()
    expect(state.value).toBe('ready')
    await flushPromises()
    expect(run.value?.calls).toHaveLength(3)
    expect(open.value?.event_uuid).toBe('dump')
  })

  it('live: an unchanged call is not drawn again', async () => {
    const { detail: open, refresh } = await setup()
    const before = open.value
    await refresh()
    expect(open.value).toBe(before)
  })

  it('live: a failed refresh keeps the call and its run', async () => {
    detail.mockResolvedValue(call('a', { trace_id: 't1' }))
    list.mockResolvedValue({ rows: [call('a'), call('b')], total: 2 })
    const { state, run, detail: open, refresh } = await setup()
    list.mockRejectedValueOnce(new Error('x'))
    await refresh()
    expect(run.value?.calls).toHaveLength(2)
    detail.mockRejectedValueOnce(new Error('x'))
    await refresh()
    expect([state.value, open.value?.id]).toEqual(['ready', 'a'])
  })

  it('live: the open call was deleted elsewhere: says so, and does not ask again', async () => {
    const { state, error, detail: open, refresh } = await setup()
    detail.mockRejectedValue(new GenAILoadError(404))
    await refresh()
    expect([state.value, error.value, open.value]).toEqual(['error', 'This call was deleted.', null])
    detail.mockClear()
    await refresh()
    expect(detail).not.toHaveBeenCalled()
  })

  it('live: a late refresh of the call before does not touch the one open now', async () => {
    const { callId, detail: open, refresh } = await setup()
    let late!: (v: unknown) => void
    detail.mockReturnValueOnce(new Promise((r) => (late = r)))
    refresh()
    await flushPromises()
    callId.value = 'b'
    await flushPromises()
    late(call('a', { service: 'late' }))
    await flushPromises()
    expect(open.value?.id).toBe('b')
  })

  it('live with no call open: nothing is asked', async () => {
    const { refresh } = await setup('')
    await refresh()
    expect(detail).not.toHaveBeenCalled()
  })
})
