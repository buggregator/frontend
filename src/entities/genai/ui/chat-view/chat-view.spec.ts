import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { chatBlocks, chatTree, type ChatChoice } from '../../lib'
import { genaiChatOf, genaiForkedChat, genaiSupportChat } from '../../mocks'
import ChatView from './chat-view.vue'

type Chat = ReturnType<typeof genaiChatOf>
const render = ({ chat, messages }: Chat, choice: Partial<ChatChoice> = {}, props: object = {}) => {
  const tree = chatTree(chat.turns)
  return mount(ChatView, {
    props: {
      turns: chat.turns,
      tree,
      blocks: chatBlocks(tree, { picked: {}, expanded: [], openCall: '', ...choice }),
      messages: new Map(messages.map((m) => [m.call_id, m])),
      openId: '',
      newIds: [],
      ...props
    }
  })
}
const count = (text: string, part: string) => text.split(part).length - 1
const failing = (n: number) =>
  genaiChatOf('c', [
    { id: 'a', at: 0, link: 'first' },
    ...Array.from({ length: n }, (_, i) => ({
      id: `t${i}`, at: i + 1, parent_id: 'a', error: 'Slow down', status_code: 429, link: i ? ('retry' as const) : ('next' as const)
    }))
  ])

describe('ChatView', () => {
  // The answers are drawn by MdText, which loads with the first one.
  beforeAll(async () => {
    render(genaiSupportChat)
    await vi.dynamicImportSettled()
  })

  it('shows every message once, though each call sends the history again', () => {
    const text = render(genaiSupportChat).text()
    for (const part of ['Where is my order A-1063?', 'Can they leave it with my neighbour?', '{"status":"shipped"}', 'You are the support agent.']) {
      expect(count(text, part)).toBe(1)
    }
  })

  it('a failed call says what failed; the one cut off shows its part of the answer first', () => {
    const wrapper = render(genaiSupportChat)
    expect(wrapper.get('[data-turn="s2"]').text()).toMatch(/error 529.*Overloaded/s)
    expect(wrapper.get('[data-turn="s4"]').text()).toMatch(/cut off.*Done: they will leave.*the stream ended/s)
    expect(wrapper.get('[data-turn="s5"]').text()).toContain('retry of #4')
  })

  it('a usual end is not named, another one is', () => {
    expect(render(genaiForkedChat).text()).not.toContain('end_turn')
    expect(render(genaiChatOf('c', [{ id: 'a', at: 0, link: 'first', finish_reason: 'max_tokens' }])).text()).toContain('max_tokens')
  })

  it('a tool call opens to its arguments and result', async () => {
    const wrapper = render(genaiSupportChat)
    const line = wrapper.get('.tool-pair button')
    expect(line.attributes('aria-expanded')).toBe('false')
    await line.trigger('click')
    expect(wrapper.get('.tool-pair').text()).toMatch(/Arguments.*Result/s)
  })

  it('a fork is a choice, and says which way is shown', async () => {
    const wrapper = render(genaiForkedChat)
    const fork = wrapper.get('[data-test="genai-fork"]')
    expect(fork.text()).toContain('The app went on from #2 twice.')
    expect(fork.get('[aria-pressed="true"]').text()).toBe('Branch 2 · 2 calls · latest')
    expect(wrapper.text()).not.toContain('Ein Becher.')
    await fork.findAll('button')[0].trigger('click')
    expect(wrapper.emitted('pick')).toEqual([['f2', 'f3']])
  })

  it('failed tries in a row are one line that opens', async () => {
    const wrapper = render(failing(4))
    expect(wrapper.get('[data-test="genai-tries"]').text()).toMatch(/#2–#5.*4 failed tries · error 429/s)
    expect(count(wrapper.text(), 'Slow down')).toBe(1)
    await wrapper.get('[data-test="genai-tries"]').trigger('click')
    expect(wrapper.emitted('expand')).toEqual([['t0']])
  })

  it('a call that is not loaded keeps its line and a place for its text', () => {
    const wrapper = render({ ...genaiSupportChat, messages: genaiSupportChat.messages.slice(0, 2) })
    expect(wrapper.findAll('[data-test="genai-turn-skeleton"]')).toHaveLength(3)
    expect(wrapper.findAll('[data-test="genai-call-line"]')).toHaveLength(5)
  })

  it('the open call is marked, a new one says so, a click opens', async () => {
    const wrapper = render(genaiSupportChat, {}, { openId: 's3', newIds: ['s5'] })
    expect(wrapper.get('[aria-current="true"]').attributes('aria-label')).toBe('Call 3')
    expect(wrapper.get('[data-turn="s5"]').text()).toContain('new')
    await wrapper.findAll('[data-test="genai-call-line"]')[1].trigger('click')
    expect(wrapper.emitted('open')).toEqual([['s2']])
  })

  it('the system prompt that changes, and messages that were not stored', () => {
    const chat = genaiChatOf('c', [
      { id: 'a', at: 0, link: 'first', system: 'One' },
      { id: 'b', at: 1, parent_id: 'a', system: 'Two' }
    ])
    chat.messages[0].omitted_messages = 12
    const text = render(chat).text()
    expect(text).toContain('12 earlier messages not stored')
    expect(count(text, 'system changed')).toBe(1)
  })
})
