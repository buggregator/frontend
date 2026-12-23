import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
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
const call = (id: string, patch: object = {}) => ({ id, trace_id: '', conversation_id: '', started_at: at, duration_ms: 10, ttft_ms: null, cost_usd: null, ...patch })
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

  it('a run is every call of the trace, whatever the filters, with the tools of its spans', async () => {
    detail.mockResolvedValue(call('a', { trace_id: 't1' }))
    list.mockResolvedValue({ rows: [call('a', { trace_id: 't1' }), call('b', { trace_id: 't1' })], total: 2 })
    const { run } = await setup()
    expect(list).toHaveBeenCalledWith({ window: 'all', trace_id: 't1' }, { limit: 500 })
    expect(run.value?.steps.map((s) => s.kind)).toEqual(['call', 'call', 'tool'])
  })

  it('no such trace on the server: the calls without tools', async () => {
    detail.mockResolvedValue(call('a', { conversation_id: 'c1', trace_id: 't1' }))
    list.mockResolvedValue({ rows: [call('a', { trace_id: 't1' })], total: 1 })
    getTraceDetail.mockRejectedValue(new Error('404'))
    const { run } = await setup()
    expect(list).toHaveBeenCalledWith({ window: 'all', conversation_id: 'c1' }, { limit: 500 })
    expect(run.value?.steps).toHaveLength(1)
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
})
