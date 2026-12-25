import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import { useTraceHeads } from './use-trace-heads'

const getTracesByIds = vi.fn()
let onTrace = () => {}
vi.mock('@/entities/sentry', () => ({
  useSentryRequests: () => ({ getTracesByIds }),
  onSentryEvent: (cb: () => void) => (onTrace = cb)
}))
const run = (groups: Parameters<typeof useTraceHeads>[0]) => effectScope().run(() => useTraceHeads(groups))!
const askedFor = (call: number) => getTracesByIds.mock.calls[call][0]

describe('useTraceHeads', () => {
  beforeEach(() => {
    getTracesByIds.mockReset().mockResolvedValue({ data: [] })
  })

  it('asks each trace once, a hundred at a time', async () => {
    const groups = ref([...Array(150)].map((_, i) => ({ traceId: `t${i}`, lastAt: 1 })))
    run(groups)
    await flushPromises()
    expect(getTracesByIds.mock.calls.map(([p]) => p.length)).toEqual([100, 50])
    groups.value = [...groups.value, { traceId: 'new', lastAt: 2 }]
    await flushPromises()
    expect(askedFor(2)).toEqual(['new'])
  })

  it('takes only its own from an older server, which answers with the newest', async () => {
    getTracesByIds.mockResolvedValue({ data: [{ trace_id: 'mine' }, { trace_id: 'other' }] })
    const heads = run(ref([{ traceId: 'mine', lastAt: 1 }, { lastAt: 1 }]))
    await flushPromises()
    expect([...heads.keys()]).toEqual(['mine'])
  })

  it('a stored trace: the fresh ones are asked again, their root may have come', async () => {
    run(ref([{ traceId: 'fresh', lastAt: 5000 }, { traceId: 'old', lastAt: 10 }]))
    await flushPromises()
    onTrace()
    expect(askedFor(1)).toEqual(['fresh'])
  })

  it('a failure leaves the groups without a head', async () => {
    getTracesByIds.mockRejectedValue(new Error('500'))
    const heads = run(ref([{ traceId: 't', lastAt: 1 }]))
    await flushPromises()
    expect(heads.size).toBe(0)
  })
})
