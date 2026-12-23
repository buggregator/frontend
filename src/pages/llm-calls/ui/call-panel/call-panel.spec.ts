import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { buildRun } from '@/entities/genai'
import { genaiCallMock, genaiCallsMock } from '@/entities/genai/mocks'
import CallPanel from './call-panel.vue'

const run = buildRun(genaiCallsMock.filter((c) => c.trace_id === genaiCallMock.trace_id), [])
const byId = (id: string) => genaiCallsMock.find((c) => c.id.startsWith(id))!

const render = (props: object = {}) =>
  mount(CallPanel, {
    props: { call: genaiCallMock, number: 5, detail: genaiCallMock, run, state: 'ready', error: '', tab: 'request', hasPrevious: true, hasNext: false, ...props },
    attachTo: document.body,
    global: { stubs: { RouterLink: RouterLinkStub } }
  })
type Panel = ReturnType<typeof render>
const tabs = (w: Panel) => w.findAll('[role="tab"]').map((t) => t.text().replace(/\s+/g, ' '))
const links = (w: Panel) => w.findAllComponents(RouterLinkStub).map((l) => l.props('to'))

describe('CallPanel', () => {
  it('says which call it is and its number, and links the dump and the trace', () => {
    const wrapper = render()
    expect(wrapper.get('h2').text()).toBe('claude-sonnet-4-5')
    expect(wrapper.text()).toContain('#5')
    expect(links(wrapper)).toEqual([
      { name: 'event-page', params: { type: 'http-dump', id: genaiCallMock.event_uuid } },
      { name: 'sentry-trace-detail', params: { traceId: genaiCallMock.trace_id } }
    ])
    expect(tabs(wrapper)).toEqual(['Call', `Messages ${genaiCallMock.messages.length}`, 'Tools 4', 'Run 7'])
  })

  it('a call of no run has no Run tab, and an address that asks for it shows the call', () => {
    const call = byId('8a0c1d2e')
    const wrapper = render({ call, detail: call, run: null, tab: 'run' })
    expect(tabs(wrapper)).toEqual(['Call', `Messages ${call.messages.length}`, 'Tools 0'])
    expect(wrapper.text()).toContain('Settings sent')
  })

  it('Messages: what this call sent, whole; the ones not stored count too', () => {
    const wrapper = render({ tab: 'conversation', detail: { ...genaiCallMock, omitted_messages: 12 } })
    expect(tabs(wrapper)[1]).toBe(`Messages ${genaiCallMock.messages.length + 12}`)
    expect(wrapper.text()).toContain('answer of this call')
  })

  it('Call: a span has no known HTTP status; the model that answered next to the one asked', () => {
    const call = byId('6e8a9b0c')
    const text = render({ call, detail: call, run: null, tab: 'request' }).text()
    expect(text).toContain('not known (span)')
    expect(text).toContain('temperature')
    expect(render({ tab: 'request' }).text()).toContain('asked for claude-sonnet-4-5')
  })

  it('Tools: what was offered to the model', () => {
    expect(render({ tab: 'tools' }).text()).toContain('Refund and warranty rules')
  })

  it('Run: opens another call, or shows the chats of the trace', async () => {
    const wrapper = render({ tab: 'run' })
    await wrapper.get('[data-step] button').trigger('click')
    await wrapper.get('[data-test="genai-only-run"]').trigger('click')
    expect((wrapper.emitted('open')![0][0] as { id: string }).id.slice(0, 8)).toBe('c1a5e4b6')
    expect(wrapper.emitted('only-run')).toHaveLength(1)
  })

  it('takes the focus, closes on Escape, and steps only where there is a call', async () => {
    const wrapper = render()
    expect(document.activeElement).toBe(wrapper.element)
    await wrapper.trigger('keydown', { key: 'Escape' })
    expect(wrapper.emitted('close')).toHaveLength(1)
    await wrapper.get('[aria-label="Previous call"]').trigger('click')
    expect(wrapper.emitted('step')).toEqual([[-1]])
    expect(wrapper.get('[aria-label="Next call"]').attributes('disabled')).toBeDefined()
  })

  it('a call that could not load says why and offers to retry', async () => {
    const wrapper = render({ detail: null, run: null, state: 'error', error: 'The server answered 404' })
    expect(wrapper.text()).toContain('The server answered 404')
    await wrapper.get('.status-panel__action').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
  })

  it('the only call of its chat: nowhere to go back or step to, and the focus stays', () => {
    ;(document.activeElement as HTMLElement | null)?.blur()
    const wrapper = render({ single: true })
    expect(wrapper.find('[data-test="genai-panel-back"]').exists()).toBe(false)
    expect(wrapper.find('[aria-label="Next call"]').exists()).toBe(false)
    expect(document.activeElement).toBe(document.body)
  })

  it('over the page it is a modal dialog', () => {
    expect(render({ modal: true }).attributes()).toMatchObject({ role: 'dialog', 'aria-modal': 'true' })
    expect(render().attributes('aria-modal')).toBeUndefined()
  })
})
