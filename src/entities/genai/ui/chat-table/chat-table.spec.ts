import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { countOf } from '@/shared/lib/formats/count-text'
import { genaiCallsMock, genaiChatOf, genaiForkedChat, genaiSupportChat } from '../../mocks'
import type { GenAIChat } from '../../types'
import ChatTable from './chat-table.vue'

const byId = (id: string) => genaiCallsMock.find((c) => c.id.startsWith(id))!
// A chat of one call, as the server sums it.
const single = (id: string): GenAIChat => {
  const call = byId(id)
  const { chat } = genaiChatOf(call.id, [{ ...call, at: 0, link: 'first' }])
  return { ...chat, duration_ms: call.duration_ms, last_call: call }
}
const failedLast = genaiChatOf('x1', [
  { id: 'x1', at: 0, link: 'first', prompt: 'Hello' },
  { id: 'x2', at: 1, parent_id: 'x1', prompt: 'Hello', error: 'Overloaded', status_code: 529 }
]).chat

const render = (chats: GenAIChat[], props: object = {}) =>
  mount(ChatTable, { props: { chats, ...props }, attachTo: document.body })
const cells = (chat: GenAIChat, props: object = {}) =>
  render([chat], props).findAll('tbody td')
    // A space between the elements, as they stand apart on screen.
    .map((d) => d.element.innerHTML.replace(/<!--.*?-->/gs, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())

describe('ChatTable', () => {
  it('a chat: how it began, the last answer, its calls and what failed; no finish reason', () => {
    const [, text, calls, model, , , duration] = cells(genaiSupportChat.chat)
    expect(text).toBe('Where is my order A-1063? Done: they will leave it at number 14.')
    expect([calls, model, duration]).toEqual([
      '2 failed 5',
      `claude-sonnet-4-5 anthropic , ${countOf(genaiSupportChat.chat.tool_calls, 'tool call')}`,
      '1 min 4 s'
    ])
  })

  it('a chat of one call reads as that call', () => {
    const [, , calls, model, tokens, cost, duration] = cells(single('a5e9c8f0'))
    expect([calls, model, duration]).toEqual(['1', 'claude-sonnet-4-5 anthropic, stream , 1 tool call', '6.42 s'])
    expect(tokens).toBe('3,810 / 412 3,290 cached')
    expect(cost).toBe('≈$0.0087')
  })

  it('the last call failed: its error, once; unknown numbers are dashes, not zeros', () => {
    const [, text, calls] = cells(failedLast)
    expect(text).toBe('Hello Overloaded')
    expect(calls).toBe('error 529 2')
    const one = render([single('f4d8b7e9')]).text()
    expect(one).toContain('price unknown')
    expect(one).not.toMatch(/\$0(\D|$)/)
  })

  it('other models and calls without a price are named', () => {
    const chat = {
      ...genaiForkedChat.chat, unpriced_calls: 2,
      models: [{ provider: 'openai', model: 'gpt-5.1', calls: 4 }, { provider: 'gemini', model: 'flash', calls: 1 }]
    }
    const [, , , model, , cost] = cells(chat)
    expect(model).toBe('gpt-5.1 + flash')
    expect(cost).toContain('+ 2 no price')
  })

  it('the number of tool calls stands apart from the names that may be cut, and on a phone too', () => {
    const chat = { ...genaiSupportChat.chat, tool_calls: 31 }
    expect(render([chat]).get('.chat-row__tools').text()).toBe(', 31 tool calls')
    expect(cells(chat, { layout: 'phone' })[1]).toContain('5 calls, 31 tool calls')
    expect(cells({ ...single('a5e9c8f0'), tool_calls: 4 }, { layout: 'phone' })[1]).toContain('4 tool calls')
  })

  it('one model of two providers: the tooltip tells them apart', () => {
    const models = [{ provider: 'openai', model: 'gpt-4o', calls: 5 }, { provider: 'azure', model: 'gpt-4o', calls: 4 }]
    const title = render([{ ...genaiSupportChat.chat, models }]).get('tbody button').attributes('title')
    expect(title).toBe('gpt-4o (openai): 5 calls\ngpt-4o (azure): 4 calls')
  })

  it('an only answer that was cut short says so, a usual end does not', () => {
    const ended = (finish_reason: string) => {
      const chat = single('a5e9c8f0')
      return cells({ ...chat, last_call: { ...chat.last_call, finish_reason } })[2]
    }
    expect(ended('length')).toBe('length 1')
    expect(ended('stop')).toBe('1')
  })

  it('marks what the last update brought', () => {
    const wrapper = render([genaiSupportChat.chat, genaiForkedChat.chat], { marks: { s1: '+2 calls' } })
    const [grown, other] = wrapper.findAll('tbody tr')
    expect(grown.text()).toContain('+2 calls')
    expect(grown.classes()).toContain('chat-table__row--new')
    expect(other.classes()).not.toContain('chat-table__row--new')
  })

  it('opens a chat by its button and by a click on the row, once', async () => {
    const wrapper = render([genaiSupportChat.chat])
    await wrapper.get('tbody button').trigger('click')
    await wrapper.get('tbody tr').trigger('click')
    expect(wrapper.emitted('select')).toHaveLength(2)
    expect(wrapper.get('tbody button').attributes('aria-label')).toBe('Open the chat: Where is my order A-1063?, 5 calls')
  })

  it('a tablet drops tokens and duration; on a phone the model and the calls go under the text', () => {
    const heads = (layout: string) => render([failedLast], { layout }).findAll('th').map((h) => h.text())
    expect(heads('narrow')).toEqual(['Last call', 'First prompt', 'Calls', 'Model', 'Cost'])
    expect(heads('phone')).toEqual(['Time', 'Chat', 'Cost'])
    expect(cells(failedLast, { layout: 'phone' })[1]).toMatch(/claude-sonnet-4-5 ?2 calls ?error 529/)
  })

  it('without a prompt it says so', () => {
    expect(cells(single('6e8a9b0c'))[1]).toContain('prompt not recorded')
  })
})
