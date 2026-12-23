import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { genaiCallMock, genaiCallsMock, genaiLiveCallMock, genaiStatsOf } from '@/entities/genai/mocks'
import type { GenAICallDetail } from '@/entities/genai/types'
import LlmCallsPage from './llm-calls-page.vue'

let calls: GenAICallDetail[]
const api = {
  list: vi.fn(async (q: Record<string, string>) => {
    const rows = calls.filter((c) => (!q.provider || c.provider === q.provider) && (!q.trace_id || c.trace_id === q.trace_id))
    return { rows, total: rows.length }
  }),
  stats: vi.fn(async () => genaiStatsOf(calls)),
  detail: vi.fn(async (id: string) => calls.find((c) => c.id === id)!),
  clear: vi.fn(async () => { calls = [] })
}
let stored: () => void
vi.mock('@/entities/genai', async (original) => ({
  ...(await original<object>()),
  useGenAIApi: () => api,
  onGenAIStored: (cb: () => void) => { stored = cb }
}))
vi.mock('@/entities/sentry/lib', () => ({ useSentryRequests: () => ({ getTraceDetail: async () => { throw new Error('404') } }) }))

vi.mock('@/widgets/ui', () => {
  const slots = { template: '<div><slot name="header" /><slot /></div>' }
  return { LayoutBase: slots, LayoutSidebar: slots, SetupGuide: slots, SetupHelpButton: slots }
})

const Slots = { template: '<div><slot name="tabs" /><slot name="toolbar" /><slot name="controls" /><slot name="header" /><slot /></div>' }
const router = () =>
  createRouter({ history: createMemoryHistory(), routes: [{ path: '/', name: 'home', component: Slots }, { path: '/llm-calls', name: 'llm-calls', component: Slots }, { path: '/:type/:id', name: 'event-page', component: Slots }, { path: '/sentry/traces/:traceId', name: 'sentry-trace-detail', component: Slots }] })

let wide = true
const render = async (path = '/llm-calls') => {
  const r = router()
  await r.push(path)
  const wrapper = mount(LlmCallsPage, {
    attachTo: document.body,
    global: { plugins: [r], stubs: { FeedFilterBar: true } }
  })
  await flushPromises()
  return { wrapper, r }
}

describe('LlmCallsPage', () => {
  beforeEach(() => {
    calls = [...genaiCallsMock]
    wide = true
    vi.clearAllMocks()
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('min-width: 1280') ? wide : false, addEventListener: () => {}, removeEventListener: () => {} }))
    setActivePinia(createPinia())
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('lists the calls with their totals and models', async () => {
    const { wrapper } = await render()
    expect(wrapper.findAll('[data-call-id]')).toHaveLength(20)
    expect(wrapper.get('[data-test="genai-total-calls"]').text()).toContain('20')
    expect(wrapper.find('.model-table').exists()).toBe(true)
  })

  it('opens a call beside the table, and gives the focus back to its row on close', async () => {
    const { wrapper, r } = await render()
    await wrapper.get(`[data-call-id="${genaiCallMock.id}"] button`).trigger('click')
    await flushPromises()
    expect(r.currentRoute.value.query.call).toBe(genaiCallMock.id)
    expect(wrapper.get('[data-test="genai-call-panel"]').text()).toContain('answer of this call')
    expect(wrapper.find('.model-table').exists()).toBe(false)

    await wrapper.get('[aria-label="Close the call"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-test="genai-call-panel"]').exists()).toBe(false)
    expect(document.activeElement?.closest('[data-call-id]')?.getAttribute('data-call-id')).toBe(genaiCallMock.id)
  })

  it('a shared link opens the call, its tab and its run in the table', async () => {
    const { wrapper } = await render(`/llm-calls?call=${genaiCallMock.id}&tab=run`)
    expect(wrapper.findAll('[data-step]')).toHaveLength(7)
    expect(wrapper.findAll('.call-table__row--dim')).toHaveLength(13)
  })

  it('goes to the next call of the table', async () => {
    const { wrapper, r } = await render(`/llm-calls?call=${genaiCallsMock[0].id}`)
    await wrapper.get('[aria-label="Next call"]').trigger('click')
    await flushPromises()
    expect(r.currentRoute.value.query.call).toBe(genaiCallsMock[1].id)
  })

  it('a stored call goes on top while the list is at its top', async () => {
    const { wrapper } = await render()
    calls = [genaiLiveCallMock, ...calls]
    stored()
    await flushPromises()
    expect(wrapper.get('[data-call-id]').attributes('data-call-id')).toBe(genaiLiveCallMock.id)
    expect(wrapper.get('[data-call-id]').text()).toContain('new')
  })

  it('a stored call of the open run is a new step of it', async () => {
    const { wrapper } = await render(`/llm-calls?call=${genaiCallMock.id}&tab=run`)
    calls = [{ ...genaiCallMock, id: 'next-step' }, ...calls]
    stored()
    await flushPromises()
    expect(wrapper.findAll('[data-step]')).toHaveLength(8)
  })

  it('no call at all: how to send the first; none in the filters: a way back', async () => {
    const filtered = await render('/llm-calls?provider=azure')
    expect(filtered.wrapper.text()).toContain('No calls match')
    await filtered.wrapper.get('.status-panel__action').trigger('click')
    await flushPromises()
    expect(filtered.r.currentRoute.value.query).toEqual({ window: 'all' })
    calls = []
    expect((await render()).wrapper.find('[data-test="genai-empty"]').exists()).toBe(true)
  })

  it('an error says what the server said and tries again', async () => {
    api.list.mockRejectedValueOnce(new Error('The server answered 500: database is locked'))
    const { wrapper } = await render()
    expect(wrapper.get('[role="alert"]').text()).toContain('database is locked')
    await wrapper.get('.status-panel__action').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-call-id]')).toHaveLength(20)
  })

  it('Clear asks first, then loads again: the server sends no notice', async () => {
    const { wrapper } = await render()
    vi.stubGlobal('confirm', vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true))
    const clear = wrapper.get('[data-test="genai-clear"]')
    await clear.trigger('click')
    expect(api.clear).not.toHaveBeenCalled()
    await clear.trigger('click')
    await flushPromises()
    expect(api.clear).toHaveBeenCalledTimes(1)
    expect(wrapper.findAll('[data-call-id]')).toHaveLength(0)
  })

  it('without room beside the table the call opens over the page', async () => {
    wide = false
    const { wrapper } = await render(`/llm-calls?call=${genaiCallMock.id}`)
    expect(wrapper.get('[data-test="genai-call-panel"]').attributes('aria-modal')).toBe('true')
  })
})
