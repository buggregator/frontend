import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import type { RelatedItem, RequestStart } from './types'
import { useRequestContext } from './use-request-context'

const item = (id: string, over: Partial<RelatedItem> = {}): RelatedItem => ({
  time: '2026-12-24T10:00:00Z', offset_ms: 0, kind: 'log', id, matched_by: 'trace', ...over
})
const answer = (over = {}) => ({
  trace_ids: ['t1'],
  items: [item('me', { matched_by: 'anchor', kind: 'exception' }), item('a')],
  nearby: [item('n', { matched_by: 'time' })],
  counts: { exception: 1, log: 1 },
  truncated: false,
  ...over
})
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const fetchMock = vi.fn()
let scope = effectScope()
const run = (start: Parameters<typeof useRequestContext>[0]) => scope.run(() => useRequestContext(start))!

describe('useRequestContext', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    scope = effectScope()
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    scope.stop()
    vi.unstubAllGlobals()
  })

  it('tells what an id ties from what is only close in time, without the event itself', async () => {
    fetchMock.mockResolvedValue(json(answer()))
    const context = run({ uuid: 'me' })
    expect(context.isLoading.value).toBe(true)
    await flushPromises()
    expect(context.anchor.value?.id).toBe('me')
    expect(context.tied.value.map((i) => i.id)).toEqual(['a'])
    expect(context.nearby.value.map((i) => i.id)).toEqual(['n'])
    expect(context.isLoading.value).toBe(false)
    expect(fetchMock.mock.calls[0][0]).toContain('/api/related?uuid=me&window_sec=2&limit=300')
  })

  it('what the server calls near stands as it is, however far from the event', async () => {
    const nearby = [item('far', { offset_ms: -599_000, matched_by: 'time' }), item('n', { offset_ms: 90, matched_by: 'time' })]
    fetchMock.mockResolvedValue(json(answer({ nearby })))
    const context = run({ uuid: 'me' })
    await flushPromises()
    expect(context.nearby.value.map((i) => i.id)).toEqual(['far', 'n'])
  })

  it('starts from a trace too, and asks nothing without a start', async () => {
    fetchMock.mockResolvedValue(json(answer()))
    const start = ref<RequestStart | null>(null)
    run(start)
    expect(fetchMock).not.toHaveBeenCalled()
    start.value = { traceId: 't1' }
    await flushPromises()
    expect(fetchMock.mock.calls[0][0]).toContain('trace_id=t1')
  })

  it.each([
    ['404', () => json({ message: 'not found' }, 404)],
    ['the page of the app', () => new Response('<!doctype html>', { status: 200 })],
    ['another shape', () => json({ data: [] })]
  ])('an older server that answers %s: nothing, and no error', async (_, reply) => {
    fetchMock.mockImplementation(async () => reply())
    const context = run({ uuid: 'me' })
    await flushPromises()
    expect(context.tied.value).toEqual([])
    expect(context.nearby.value).toEqual([])
    expect(context.error.value).toBe('')
  })

  it('a failure is said, and asking again clears it', async () => {
    fetchMock.mockResolvedValueOnce(json({ message: 'database is locked' }, 500))
    const context = run({ uuid: 'me' })
    await flushPromises()
    expect(context.error.value).toBe('database is locked')
    fetchMock.mockResolvedValueOnce(json(answer()))
    const again = context.reload()
    expect(context.error.value).toBe('database is locked')
    await again
    expect(context.error.value).toBe('')
    expect(context.tied.value).toHaveLength(1)
  })

  it('another event: the old answer goes at once and a late one is dropped', async () => {
    fetchMock.mockResolvedValueOnce(json(answer()))
    const id = ref('me')
    const context = run(() => ({ uuid: id.value }))
    await flushPromises()

    let late!: (r: Response) => void
    fetchMock.mockReturnValueOnce(new Promise((resolve) => (late = resolve)))
    id.value = 'second'
    await flushPromises()
    expect(context.tied.value).toEqual([])

    fetchMock.mockResolvedValueOnce(json(answer({ items: [item('third')], nearby: [] })))
    id.value = 'third'
    await flushPromises()
    late(json(answer()))
    await flushPromises()
    expect(context.tied.value.map((i) => i.id)).toEqual(['third'])
  })
})
