import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, ref } from 'vue'
import { answer, detail, ITEMS } from './request-mocks'
import { useOpenedRequest, type OpenedRequest } from './use-opened-request'

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }))
let related: (url: string) => Promise<Response>
const open = async (id: string) => {
  const eventId = ref(id)
  let request!: OpenedRequest
  mount(defineComponent({ setup: () => ((request = useOpenedRequest(eventId)), () => null) }))
  await flushPromises()
  return { eventId, request }
}

describe('useOpenedRequest', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('fetch', vi.fn((url: string) => (String(url).includes('/api/related') ? related(String(url)) : json(detail()))))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('stays a request when the event it was opened from is deleted', async () => {
    related = () => json(answer(ITEMS))
    const { eventId, request } = await open('err')
    eventId.value = 'mail'
    await flushPromises()
    related = (url) => (url.includes('uuid=err') ? json({ message: 'event not found' }, 404) : json(answer(ITEMS.filter((i) => i.id !== 'err'))))
    await request.reload()
    await flushPromises()
    expect(request.isRequest.value).toBe(true)
    expect(request.sections.value.map(({ id }) => id)).toContain('trace')
  })

  it('keeps what is shown when a refresh fails once', async () => {
    related = () => json(answer(ITEMS))
    const { request } = await open('err')
    related = () => json({ message: 'database is locked' }, 503)
    await request.reload()
    await flushPromises()
    expect(request.isRequest.value).toBe(true)
  })

  it('has the trace when the limit of the answer left its root out', async () => {
    related = () => json(answer(ITEMS.filter((i) => i.kind !== 'transaction'), { counts: { transaction: 1 }, truncated: true }))
    const { request } = await open('err')
    expect(request.detail.value?.trace_id).toBe('t1')
  })
})
