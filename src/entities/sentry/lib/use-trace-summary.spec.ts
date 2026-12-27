import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Sentry } from '../types'
import { useTraceSummary } from './use-trace-summary'

const span = (span_id: string) => ({ span_id, start_offset_ms: 0, duration_ms: 1 })
const answer = (trace_id: string, more: object = {}) =>
  new Response(
    JSON.stringify({
      trace_id,
      transaction: { transaction_name: 'POST /checkout', op: 'http.server', duration_ms: 5 },
      spans: [span('b1'), span('b2')],
      ...more
    }),
    { headers: { 'content-type': 'application/json' } }
  )
const errorOf = (trace_id: string) => ({ contexts: { trace: { trace_id } } }) as unknown as Sentry

// The link to the trace says the number the trace page shows (#12172).
describe('useTraceSummary: span count', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockReset()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('is the count of the server, the root included', async () => {
    fetchMock.mockResolvedValue(answer('t1', { summary: { span_count: 3 } }))
    const { summary } = useTraceSummary(errorOf('t1'))
    await flushPromises()
    expect(summary.value?.span_count).toBe(3)
  })

  it('an older server without a summary: the spans it sent', async () => {
    fetchMock.mockResolvedValue(answer('t2'))
    const { summary } = useTraceSummary(errorOf('t2'))
    await flushPromises()
    expect(summary.value?.span_count).toBe(2)
  })
})
