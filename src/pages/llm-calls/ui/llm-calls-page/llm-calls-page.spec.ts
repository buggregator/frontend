import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { genaiChatOf, genaiForkedChat, genaiStatsOf, genaiSupportChat } from '@/entities/genai/mocks'
import type { GenAIChat } from '@/entities/genai/types'
import { listVisit, updateVisit } from '../../lib'
import LlmCallsPage from './llm-calls-page.vue'

const support: GenAIChat = genaiSupportChat.chat
const forked: GenAIChat = genaiForkedChat.chat
const live = genaiChatOf('n1', [{ id: 'n1', at: 0, link: 'first', prompt: 'Hello' }]).chat
let chats: GenAIChat[]
const api = {
  chats: vi.fn(async (q: Record<string, string>) => {
    const rows = chats.filter((c) => !q.provider || c.models.some((m) => m.provider === q.provider))
    return { rows, total: rows.length }
  }),
  stats: vi.fn(async () => genaiStatsOf([...genaiSupportChat.chat.turns, ...genaiForkedChat.chat.turns])),
  clear: vi.fn(async () => { chats = [] })
}
let stored: () => void
vi.mock('@/entities/genai', async (original) => ({
  ...(await original<object>()),
  useGenAIApi: () => api,
  onGenAIStored: (cb: () => void) => { stored = cb }
}))

vi.mock('@/widgets/ui', async () => {
  const slots = { template: '<div><slot name="header" /><slot /></div>' }
  return { PageFrame: (await import('@/widgets/ui/page-frame')).PageFrame, SetupGuide: slots, SetupHelpButton: slots }
})

const Slots = { template: '<div><slot name="tabs" /><slot name="toolbar" /><slot name="controls" /><slot name="header" /><slot /></div>' }
const router = () =>
  createRouter({ history: createMemoryHistory(), routes: [{ path: '/', name: 'home', component: Slots }, { path: '/llm-calls', name: 'llm-calls', component: Slots }, { path: '/llm-calls/chat/:chatId', name: 'llm-chat', component: Slots }] })

const render = async (path = '/llm-calls') => {
  const r = router()
  await r.push(path)
  const wrapper = mount(LlmCallsPage, {
    attachTo: document.body,
    global: { plugins: [r] }
  })
  await flushPromises()
  return { wrapper, r }
}

describe('LlmCallsPage', () => {
  beforeEach(() => {
    chats = [support, forked]
    listVisit.value = null
    vi.clearAllMocks()
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('min-width'), addEventListener: () => {}, removeEventListener: () => {} }))
    setActivePinia(createPinia())
    // jsdom has no scrolling.
    Element.prototype.scrollTo = vi.fn()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('lists the chats with the totals and models of their calls', async () => {
    const { wrapper } = await render()
    expect(wrapper.findAll('[data-chat-id]')).toHaveLength(2)
    expect(wrapper.get('[data-test="genai-totals"]').text()).toMatch(/Chats 2.*Calls 10/s)
    // The models open on demand.
    expect(wrapper.find('.model-table').exists()).toBe(false)
    await wrapper.get('[data-test="genai-by-model"]').trigger('click')
    expect(wrapper.find('.model-table').exists()).toBe(true)
    expect(wrapper.find('.model-table').exists()).toBe(true)
  })

  it('a row opens the whole chat; the filters go along for the way back', async () => {
    const { wrapper, r } = await render('/llm-calls?provider=anthropic')
    await wrapper.get('[data-chat-id="f1"] button').trigger('click')
    await flushPromises()
    expect(r.currentRoute.value.fullPath).toBe('/llm-calls/chat/f1?provider=anthropic')
    expect(listVisit.value).toMatchObject({ chatIds: ['s1', 'f1'], chatId: 'f1' })
  })

  it('back from a chat: the focus is on the row of the chat read last', async () => {
    const { wrapper } = await render()
    await wrapper.get('[data-chat-id="s1"] button').trigger('click')
    updateVisit({ chatId: 'f1', isReturning: true })
    wrapper.unmount()
    await render()
    expect(document.activeElement?.closest('[data-chat-id]')?.getAttribute('data-chat-id')).toBe('f1')
  })

  it('another visit of the list starts at its top', async () => {
    const { wrapper } = await render()
    await wrapper.get('[data-chat-id="s1"] button').trigger('click')
    wrapper.unmount()
    ;(document.activeElement as HTMLElement | null)?.blur()
    await render()
    expect(document.activeElement).toBe(document.body)
  })

  it('live: a new chat goes on top, and one with new calls says how many', async () => {
    const { wrapper } = await render()
    chats = [live, { ...forked, calls: 7 }, support]
    stored()
    await flushPromises()
    const [first, second] = wrapper.findAll('[data-chat-id]')
    expect([first.attributes('data-chat-id'), first.text()]).toEqual(['n1', expect.stringContaining('new')])
    expect([second.attributes('data-chat-id'), second.text()]).toEqual(['f1', expect.stringContaining('+2 calls')])
  })

  it('no chat at all: how to send the first; none in the filters: a way back', async () => {
    const filtered = await render('/llm-calls?provider=azure')
    expect(filtered.wrapper.text()).toContain('No chats match')
    await filtered.wrapper.get('.status-panel__action').trigger('click')
    await flushPromises()
    expect(filtered.r.currentRoute.value.query).toEqual({ window: 'all' })
    chats = []
    expect((await render()).wrapper.find('[data-test="genai-empty"]').exists()).toBe(true)
  })

  it('an error says what the server said and tries again', async () => {
    api.chats.mockRejectedValueOnce(new Error('The server answered 500: database is locked'))
    const { wrapper } = await render()
    expect(wrapper.get('[role="alert"]').text()).toContain('database is locked')
    await wrapper.get('.status-panel__action').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-chat-id]')).toHaveLength(2)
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
    expect(wrapper.findAll('[data-chat-id]')).toHaveLength(0)
  })
})
