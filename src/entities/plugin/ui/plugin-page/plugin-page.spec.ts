import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { normalizePluginEvent } from '../../lib'
import { failedMessageMock, pluginCardMock, pluginEdgeMock } from '../../mocks'
import type { PluginPayload } from '../../types'
import PluginPage from './plugin-page.vue'

const page = (mock: { payload: PluginPayload } = pluginCardMock, over: Partial<PluginPayload> = {}) =>
  mount(PluginPage, {
    props: { event: normalizePluginEvent({ ...pluginCardMock, payload: { ...mock.payload, ...over } }) }
  })
const block = (w: ReturnType<typeof page>, title: string) =>
  w.findAll('section').find((s) => s.find('h3').exists() && s.get('h3').text() === title)!

describe('PluginPage', () => {
  it('the head: the title, the labels with their colours, the plugin', () => {
    const w = page()
    expect(w.get('h2').text()).toBe('charge.failed')
    const labels = w.findAll('[data-test="plugin-label"]')
    expect(labels.map((l) => l.text())).toEqual(['failed', 'stripe'])
    expect(labels[0].classes()).toContain('event-tag--err')
    expect(w.get('[data-test="plugin-name"]').text()).toBe('plugin stripe')
  })

  it('draws the blocks in the order of the plugin, then the request', () => {
    expect(page().findAll('h3').map((h) => h.text())).toEqual([
      'Message', 'Tags', 'Charge', 'Lines', 'Metadata', 'Request as sent'
    ])
  })

  it('a value without text keeps its row', () => {
    expect(block(page(), 'Charge').text()).toContain('Customer')
  })

  it('code of no language is words and wraps, code of a language scrolls', () => {
    const w = page(pluginCardMock, {
      blocks: [
        { type: 'code', title: 'testTotal', code: 'Failed asserting that two arrays are identical.' },
        { type: 'code', title: 'Query', code: 'select 1', language: 'sql' }
      ]
    })
    expect(block(w, 'testTotal').get('pre').attributes('style')).toContain('pre-wrap')
    expect(block(w, 'Query').get('pre').attributes('style')).not.toContain('pre-wrap')
  })

  it('markup and addresses of a sender stay text', async () => {
    const w = page()
    // The highlighter loads after the first snippet.
    await new Promise((done) => setTimeout(done, 50))
    expect(block(w, 'Message').text()).toContain('<b>card</b>')
    expect(block(w, 'Lines').get('td').text()).toContain('<img src=x')
    expect(block(w, 'Metadata').text()).toContain('<script>alert(1)</script>')
    expect(w.find('img, script, a, b').exists()).toBe(false)
  })

  it('says what is empty, and shows a block it does not know as sent', () => {
    const w = page(pluginEdgeMock)
    expect(block(w, 'Empty table').text()).toContain('No rows.')
    expect(block(w, 'Empty values').text()).toContain('No values.')
    expect(block(w, 'Empty labels').text()).toContain('No labels.')
    const unknown = block(w, 'From a newer server').text()
    expect(unknown).toContain('does not know the block «chart»')
    expect(unknown).toContain('"points"')
    expect(w.find('[data-test="plugin-request"]').exists()).toBe(false)
  })

  it('a card without blocks says so', () => {
    expect(page(pluginCardMock, { blocks: [] }).get('[data-test="plugin-empty"]').text()).toContain('stripe')
    expect(page().find('[data-test="plugin-empty"]').exists()).toBe(false)
  })

  it('a failed message: plain words, what to do, its bytes as text or hex; Lua under closed details', async () => {
    const w = mount(PluginPage, {
      props: { event: normalizePluginEvent(failedMessageMock) },
      global: { stubs: { RouterLink: { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' } } }
    })
    const note = w.get('[data-test="plugin-failed"]')
    expect(note.text()).toContain('could not read this message. The plugin says: not an RFC 5424 message.')
    expect(note.get('details').attributes('open')).toBeUndefined()
    expect(w.findAll('h3').map((h) => h.text())).toEqual(['Message as sent'])
    const message = w.get('[data-test="plugin-message"]')
    expect(message.text()).toContain('172.17.0.1:53122')
    expect(message.text()).toContain('<b>old</b>')
    expect(message.find('b').exists()).toBe(false)
    await message.get('[data-test="wire-hex"]').trigger('click')
    expect(message.text()).toContain('3c 62 3e')
  })
})
