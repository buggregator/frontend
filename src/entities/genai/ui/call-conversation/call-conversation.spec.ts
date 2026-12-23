import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { genaiCallMock, genaiCallsMock } from '../../mocks'
import CallConversation from './call-conversation.vue'

const render = (patch: object = {}) =>
  mount(CallConversation, { props: { call: { ...genaiCallMock, ...patch } }, attachTo: document.body })
const byId = (id: string) => genaiCallsMock.find((c) => c.id.startsWith(id))!

describe('CallConversation', () => {
  it('shows the system prompt, the last messages and the answer with its tool call', () => {
    const text = render().text()
    expect(text).toContain('support agent of Hearth & Home')
    expect(text).toContain('answer of this call')
    expect(text).toContain('send_reply')
    expect(text).toContain('result of search_kb')
  })

  it('opens the earlier messages and keeps the focus in the conversation', async () => {
    const wrapper = render()
    const button = wrapper.get('[data-test="genai-earlier"]')
    expect(button.text()).toBe('Show 5 earlier messages')
    expect(wrapper.text()).not.toContain('order #48213')
    await button.trigger('click')
    expect(wrapper.text()).toContain('order #48213')
    expect(wrapper.find('[data-test="genai-earlier"]').exists()).toBe(false)
    expect(wrapper.element.contains(document.activeElement)).toBe(true)
  })

  it('a failed call shows the error instead of an answer', () => {
    const wrapper = render(byId('f4d8b7e9'))
    expect(wrapper.text()).toContain('HTTP 529')
    expect(wrapper.text()).toContain('overloaded_error: Overloaded')
  })

  it('says what the server did not store', () => {
    expect(render({ omitted_messages: 12 }).text()).toContain('12 earlier messages not stored')
    const cut = render(byId('0e2a3b4c')).text()
    expect(cut).toContain('truncated')
    expect(cut).toContain('larger than what Buggregator keeps')
  })

  it('a span without messages explains how to record them', () => {
    const text = render(byId('6e8a9b0c')).text()
    expect(text).toContain('Prompts were not recorded')
    expect(text).toContain('OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT=span_only')
    expect(text).toContain('send_default_pii=True')
    // sentry-sdk 3 refuses it.
    expect(text).not.toContain('include_prompts')
  })

  it('a file shows its type and size, an unknown part its type', () => {
    const parts = [{ type: 'blob', mime_type: 'image/png', size: 186368 }, { type: 'web_search' }]
    const text = render({ messages: [{ role: 'user', parts }] }).text()
    expect(text).toContain('image/png')
    expect(text).toContain('182')
    expect(text).toContain('web_search')
  })

  it('text of the conversation is text, never markup', () => {
    const parts = [{ type: 'text', content: '<img src=x onerror=alert(1)>' }]
    const wrapper = render({ messages: [{ role: 'user', parts }], output: [] })
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.text()).toContain('<img src=x')
  })
})
