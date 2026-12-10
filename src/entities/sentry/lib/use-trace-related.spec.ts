import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { useEventsStore } from '@/shared/stores'
import { useTraceRelated } from './use-trace-related'

const answer = (traceId: string) => ({
  trace_id: traceId,
  exceptions: [{ id: 'e1', exception_type: 'RuntimeException', received_at: '2026-12-10T10:00:00Z' }],
  logs: [],
  logs_total: 0
})
const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })

describe('useTraceRelated', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    setActivePinia(createPinia())
    useEventsStore().setActiveProjectKey('shop')
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockReset()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('asks the trace in the selected project', async () => {
    fetchMock.mockResolvedValue(json(answer('t1')))
    const { related } = useTraceRelated(ref('t1'))
    await flushPromises()
    const [url] = fetchMock.mock.calls[0] as [string]
    expect(url).toContain('/api/traces/t1/related?project=shop')
    expect(related.value?.exceptions).toHaveLength(1)
  })

  it('an older server answers the SPA page: nothing known, no error', async () => {
    fetchMock.mockResolvedValue(new Response('<html></html>', { headers: { 'content-type': 'text/html' } }))
    const { related, error } = useTraceRelated(ref('t1'))
    await flushPromises()
    expect(related.value).toBeNull()
    expect(error.value).toBeNull()
  })

  it('an answer of another shape: nothing known', async () => {
    fetchMock.mockResolvedValue(json({ data: [], meta: {} }))
    const { related, error } = useTraceRelated(ref('t1'))
    await flushPromises()
    expect(related.value).toBeNull()
    expect(error.value).toBeNull()
  })

  it('a failed request is an error', async () => {
    fetchMock.mockResolvedValue(new Response('x', { status: 500, statusText: 'Server Error' }))
    const { error } = useTraceRelated(ref('t1'))
    await flushPromises()
    expect(error.value).toContain('500')
  })

  it('drops the answer for a trace no longer selected', async () => {
    let first: (r: Response) => void = () => {}
    fetchMock
      .mockImplementationOnce(() => new Promise<Response>((resolve) => (first = resolve)))
      .mockResolvedValueOnce(json(answer('t2')))
    const id = ref<string | null>('t1')
    const { related } = useTraceRelated(id)
    id.value = 't2'
    await nextTick()
    await flushPromises()
    first(json(answer('t1')))
    await flushPromises()
    expect(related.value?.trace_id).toBe('t2')
  })

  it('nothing selected: nothing asked', async () => {
    const { related, isLoading } = useTraceRelated(ref(null))
    await flushPromises()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(related.value).toBeNull()
    expect(isLoading.value).toBe(false)
  })
})
