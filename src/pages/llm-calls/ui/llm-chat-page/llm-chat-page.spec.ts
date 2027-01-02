import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { GenAILoadError } from '@/entities/genai'
import { genaiCallMock, genaiChatOf, genaiForkedChat, genaiSupportChat } from '@/entities/genai/mocks'
import { listVisit } from '../../lib'
import LlmChatPage from './llm-chat-page.vue'

let mock = genaiSupportChat
const api = {
  chat: vi.fn(async (_id: string) => mock.chat),
  chatMessages: vi.fn(async (_id: string, offset: number, limit: number) => mock.messages.slice(offset, offset + limit)),
  detail: vi.fn(async (id: string) => ({ ...genaiCallMock, ...mock.chat.turns.find((t) => t.id === id), trace_id: '' })),
  list: vi.fn(async () => ({ rows: [], total: 0 }))
}
let stored: () => void
vi.mock('@/entities/genai', async (original) => ({
  ...(await original<object>()),
  useGenAIApi: () => api,
  onGenAIStored: (cb: () => void) => { stored = cb }
}))
vi.mock('@/entities/sentry/lib', () => ({ useSentryRequests: () => ({ getTraceDetail: async () => { throw new Error('404') } }) }))
vi.mock('@/widgets/ui', async () => {
  return { PageFrame: (await import('@/widgets/ui/page-frame')).PageFrame }
})

const Slots = { template: '<div><slot /></div>' }
let wide = true
const render = async (path = '/llm-calls/chat/s1') => {
  const r = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: Slots },
      { path: '/llm-calls', name: 'llm-calls', component: Slots },
      { path: '/llm-calls/chat/:chatId', name: 'llm-chat', component: Slots },
      { path: '/:type/:id', name: 'event-page', component: Slots },
      { path: '/sentry/traces/:traceId', name: 'sentry-trace-detail', component: Slots }
    ]
  })
  await r.push(path)
  const wrapper = mount(LlmChatPage, { attachTo: document.body, global: { plugins: [r] } })
  await flushPromises()
  const at = () => r.currentRoute.value.fullPath
  return { wrapper, r, at }
}
const line = (id: string) => `[data-turn="${id}"] [data-test="genai-call-line"]`
const escape = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))

describe('LlmChatPage', () => {
  beforeEach(() => {
    mock = genaiSupportChat
    wide = true
    listVisit.value = null
    vi.clearAllMocks()
    vi.stubGlobal('matchMedia', () => ({ matches: wide, addEventListener: () => {}, removeEventListener: () => {} }))
    setActivePinia(createPinia())
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('shows the conversation, its sums and its calls', async () => {
    const { wrapper } = await render()
    expect(wrapper.get('.chat-summary').text()).toMatch(/5 calls, 2 failed/)
    expect(wrapper.findAll('[data-turn]')).toHaveLength(5)
    expect(wrapper.findAll('[data-index-call]')).toHaveLength(5)
    expect(wrapper.get('.chat-view').text()).toContain('Can they leave it with my neighbour?')
  })

  it('a call opens in place of the list, and closing gives the focus back to its line', async () => {
    const { wrapper, at } = await render('/llm-calls/chat/s1?provider=openai')
    await wrapper.get(line('s3')).trigger('click')
    await flushPromises()
    expect(at()).toBe('/llm-calls/chat/s1?provider=openai&call=s3')
    expect(wrapper.get('[data-test="genai-call-panel"]').text()).toContain('#3')
    expect(wrapper.find('[data-index-call]').exists()).toBe(false)

    escape()
    await flushPromises()
    expect(at()).toBe('/llm-calls/chat/s1?provider=openai')
    expect(document.activeElement?.closest('[data-turn]')?.getAttribute('data-turn')).toBe('s3')
  })

  it('Escape with nothing open goes to the list and its filters', async () => {
    const { at } = await render('/llm-calls/chat/s1?provider=openai')
    escape()
    await flushPromises()
    expect(at()).toBe('/llm-calls?provider=openai')
  })

  it('a link to a call opens the chat at that call, under the id of the chat', async () => {
    const { wrapper, at } = await render('/llm-calls/chat/s3?call=s3&tab=tools')
    expect(at()).toBe('/llm-calls/chat/s1?call=s3&tab=tools')
    expect(api.chat).toHaveBeenCalledTimes(1)
    expect(wrapper.get('[role="tab"][aria-selected="true"]').text()).toContain('Tools')
  })

  it('goes to the next call by the arrow, whatever branch it is in', async () => {
    mock = genaiForkedChat
    const { wrapper, at } = await render('/llm-calls/chat/f1?call=f2')
    await wrapper.get('[aria-label="Next call"]').trigger('click')
    await flushPromises()
    expect(at()).toContain('call=f3')
    // The answer is drawn by MdText, a chunk of its own.
    await vi.waitFor(() => expect(wrapper.get('.chat-view').text()).toContain('Ein Becher.'), { timeout: 4000 })
    expect(wrapper.find('[data-turn="f4"]').exists()).toBe(false)
  })

  it('a chat of one call shows that call at once, without a list of one', async () => {
    mock = genaiChatOf('o', [{ id: 'o', at: 0, link: 'first', prompt: 'Hi' }])
    const { wrapper, at } = await render('/llm-calls/chat/o')
    expect(wrapper.get('[data-test="genai-call-panel"]').text()).toContain('#1')
    expect(wrapper.find('[data-test="genai-panel-back"]').exists()).toBe(false)
    expect(at()).toBe('/llm-calls/chat/o')
  })

  it('live: a new call is part of the text and of the sums', async () => {
    const { wrapper } = await render()
    const { chat, messages } = genaiChatOf('s1', [{ id: 's6', at: 90, parent_id: 's5', answer: 'Bye', says: [{ type: 'text', content: 'Bye' }] }])
    mock = {
      chat: { ...mock.chat, calls: 6, turns: [...mock.chat.turns, ...chat.turns] },
      messages: [...mock.messages, ...messages]
    }
    stored()
    await flushPromises()
    expect(wrapper.get('[data-turn="s6"]').text()).toContain('new')
    expect(wrapper.get('.chat-summary').text()).toContain('6 calls')
  })

  it('live: a new branch leaves the text being read, and a button leads to it', async () => {
    const step = (id: string, at: number, parent_id: string, patch = {}) => ({ id, at, parent_id, prompt: id, ...patch })
    const steps = [step('a', 0, '', { link: 'first' }), step('b', 1, 'a'), step('c', 2, 'b')]
    mock = genaiChatOf('a', steps)
    // No layout here: all blocks end below the screen, so this is not the end.
    const rect = vi.spyOn(Element.prototype, 'getBoundingClientRect')
      .mockImplementation(() => ({ top: 0, bottom: 900 }) as DOMRect)
    const { wrapper } = await render('/llm-calls/chat/a')
    const turns = () => wrapper.findAll('[data-turn]').map((t) => t.attributes('data-turn'))
    rect.mockImplementation(function (this: Element) {
      return { top: 0, bottom: this.tagName === 'MAIN' ? 500 : 900 } as DOMRect
    })
    wrapper.get('main').element.dispatchEvent(new Event('scroll'))
    await new Promise((r) => requestAnimationFrame(r))

    mock = genaiChatOf('a', [...steps, step('d', 3, 'a', { link: 'fork' })])
    stored()
    await flushPromises()
    expect(turns()).toEqual(['a', 'b', 'c'])
    expect(wrapper.get('[data-test="genai-new-calls"]').text()).toBe('1 new call')

    await wrapper.get('[data-test="genai-new-calls"]').trigger('click')
    await flushPromises()
    expect(turns()).toEqual(['a', 'd'])
    expect(wrapper.find('[data-test="genai-new-calls"]').exists()).toBe(false)
    rect.mockRestore()
  })

  it('live: a retry that goes on does not take away the call being read', async () => {
    const steps = [
      { id: 'a', at: 0, link: 'first' as const, prompt: 'q1' },
      { id: 'b', at: 1, parent_id: 'a', prompt: 'q2' },
      { id: 'c', at: 2, parent_id: 'b', prompt: 'q3' },
      { id: 'r', at: 3, parent_id: 'a', prompt: 'q2', link: 'retry' as const }
    ]
    mock = genaiChatOf('a', steps)
    // The screen is 300 high: `c` is at its top, the end of `r` below it.
    const tops: Record<string, number> = { a: -400, b: -200, c: 0, r: 200 }
    const rect = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const top = tops[(this as HTMLElement).dataset.turn ?? ''] ?? 0
      return { top, bottom: top + (this.tagName === 'MAIN' ? 300 : 200) } as DOMRect
    })
    const { wrapper } = await render('/llm-calls/chat/a')
    const turns = () => wrapper.findAll('[data-turn]').map((t) => t.attributes('data-turn'))
    expect(turns()).toEqual(['a', 'b', 'c', 'r'])

    mock = genaiChatOf('a', [...steps, { id: 's', at: 4, parent_id: 'r' }])
    stored()
    await flushPromises()
    expect(turns()).toEqual(['a', 'b', 'c'])
    rect.mockRestore()
  })

  it('live: at the end, a call in the branch that is closed is said too', async () => {
    mock = genaiForkedChat
    const { wrapper } = await render('/llm-calls/chat/f1')
    await wrapper.get('[data-test="genai-fork"] :is(button, input)').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-turn="f3"]').exists()).toBe(true)
    const more = genaiChatOf('f1', [{ id: 'f6', at: 30, parent_id: 'f5' }])
    mock = {
      chat: { ...mock.chat, turns: [...mock.chat.turns, ...more.chat.turns] },
      messages: [...mock.messages, ...more.messages]
    }
    stored()
    await flushPromises()
    expect(wrapper.find('[data-turn="f3"]').exists()).toBe(true)
    expect(wrapper.get('[data-test="genai-new-calls"]').text()).toBe('1 new call')
  })

  it('live: the only call stays open when a second one comes, on its tab', async () => {
    const steps = [{ id: 'o', at: 0, link: 'first' as const, prompt: 'Hi' }]
    mock = genaiChatOf('o', steps)
    const { wrapper, at } = await render('/llm-calls/chat/o')
    await wrapper.findAll('[role="tab"]').find((t) => t.text().includes('Tools'))!.trigger('click')
    await flushPromises()
    const selected = () => wrapper.get('[role="tab"][aria-selected="true"]').text()
    expect(selected()).toContain('Tools')
    const panel = wrapper.get('[data-test="genai-call-panel"]').element
    mock = genaiChatOf('o', [...steps, { id: 'p', at: 5, parent_id: 'o' }])
    stored()
    await flushPromises()
    expect(at()).toBe('/llm-calls/chat/o?call=o&tab=tools')
    expect(wrapper.get('[data-test="genai-call-panel"]').element).toBe(panel)
    expect(wrapper.find('[data-test="genai-panel-back"]').exists()).toBe(true)
    expect(selected()).toContain('Tools')
  })

  it('live: the chat became a part of another: its address follows, nothing loads again', async () => {
    const { wrapper, at } = await render()
    mock = { ...mock, chat: { ...mock.chat, id: 'big' } }
    stored()
    await flushPromises()
    expect(at()).toBe('/llm-calls/chat/big')
    expect(wrapper.findAll('[data-turn]')).toHaveLength(5)
    expect(api.chat).toHaveBeenCalledTimes(2)
  })

  it('the arrows go through the chats of the list', async () => {
    listVisit.value = { key: '', chatIds: ['f1', 's1'], chatId: 's1', scrollTop: 0, isReturning: false }
    const { wrapper, at } = await render()
    expect(wrapper.get('[aria-label="Next chat"]').attributes('disabled')).toBeDefined()
    mock = genaiForkedChat
    await wrapper.get('[aria-label="Previous chat"]').trigger('click')
    await flushPromises()
    expect(at()).toBe('/llm-calls/chat/f1')
    expect(wrapper.get('.chat-view').text()).toContain('Une tasse.')
    expect(listVisit.value.chatId).toBe('f1')
  })

  it('no room beside the text: the calls are a dialog, and a call opens over the page', async () => {
    wide = false
    const { wrapper } = await render()
    expect(wrapper.find('[data-index-call]').exists()).toBe(false)
    await wrapper.get('[data-test="genai-open-calls"]').trigger('click')
    expect(wrapper.get('[data-test="genai-calls-drawer"]').attributes('aria-modal')).toBe('true')
    await wrapper.get('[data-index-call="s2"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="genai-call-panel"]').attributes('aria-modal')).toBe('true')
    await wrapper.get('[data-test="genai-panel-back"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-test="genai-calls-drawer"]').exists()).toBe(true)
  })

  it('a long chat: a result without its tool call gets its box, also after a failed load', async () => {
    const part = { type: 'tool_call_response', id: 'gone', response: 'LOST' }
    mock = genaiChatOf('t0', Array.from({ length: 120 }, (_, i) => ({
      id: `t${i}`, at: i, ...(i ? { parent_id: `t${i - 1}` } : { link: 'first' as const }),
      ...(i === 110 ? { asks: [{ role: 'tool', parts: [part] }] } : {})
    })))
    // Only the last calls are near the screen.
    const rect = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const id = (this as HTMLElement).dataset.turn
      const top = id ? (Number(id.slice(1)) - 118) * 200 : 0
      return { top, bottom: top + (this.tagName === 'MAIN' ? 400 : 200) } as DOMRect
    })
    const page = api.chatMessages.getMockImplementation()!
    let isDown = true
    api.chatMessages.mockImplementation(async (id, offset, limit) => {
      if (isDown && offset === 0) throw new Error('database is locked')
      return page(id, offset, limit)
    })
    const { wrapper } = await render('/llm-calls/chat/t0')
    const box = () => wrapper.get('[data-turn="t110"]').text()
    expect(box()).not.toContain('LOST')

    isDown = false
    await wrapper.get('[data-test="genai-text-retry"]').trigger('click')
    await flushPromises()
    expect(box()).toContain('LOST')
    expect(wrapper.find('[data-test="genai-text-retry"]').exists()).toBe(false)
    api.chatMessages.mockImplementation(page)
    rect.mockRestore()
  })

  it('deleted: says so and offers the list; another failure is tried again', async () => {
    api.chat.mockRejectedValueOnce(new GenAILoadError(404))
    const gone = await render()
    expect(gone.wrapper.text()).toContain('No such chat')
    await gone.wrapper.get('.status-panel__action').trigger('click')
    await flushPromises()
    expect(gone.at()).toBe('/llm-calls')
    gone.wrapper.unmount()

    api.chat.mockRejectedValueOnce(new Error('database is locked'))
    const { wrapper } = await render()
    expect(wrapper.get('[role="alert"]').text()).toContain('database is locked')
    await wrapper.get('.status-panel__action').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-turn]')).toHaveLength(5)
  })

  it('spans without messages: one note on top, then the calls', async () => {
    mock = genaiChatOf('m', [{ id: 'm1', at: 0, link: 'first' }, { id: 'm2', at: 1 }])
    const { wrapper } = await render('/llm-calls/chat/m')
    expect(wrapper.findAll('.not-recorded')).toHaveLength(1)
    expect(wrapper.findAll('[data-test="genai-call-line"]')).toHaveLength(2)
  })
})
