import { describe, expect, it } from 'vitest'
import { pluginCardMock, pluginEdgeMock } from '../mocks'
import type { PluginPayload } from '../types'
import { normalizePluginEvent } from './normalize-plugin-event'
import { leadFacts } from './plugin-event'
import { pluginSummary } from './plugin-summary'

const payload = pluginCardMock.payload as PluginPayload

describe('a plugin card in one line', () => {
  it('the plugin and its text; a red label does not make it an error', () => {
    expect(pluginSummary(payload)).toEqual({
      kind: 'Plugin', title: 'charge.failed', line: 'stripe: Your card was declined. Try another <b>card</b>.'
    })
  })

  it('without a text: its first values, an empty one is left out', () => {
    const blocks = payload.blocks.filter((b) => b.type !== 'text')
    const summary = pluginSummary({ ...payload, blocks })
    expect(summary.line).toBe('stripe: Amount 2000, Receipt javascript:alert(1)')
  })

  it('long values are cut', () => {
    expect(leadFacts(pluginEdgeMock.payload)[0].value.length).toBeLessThan(70)
  })

  it('a colour the UI does not know is plain', () => {
    expect(normalizePluginEvent(pluginEdgeMock).labels).toMatchObject([{ color: 'amber' }, { text: 'odd', color: 'gray' }])
  })
})
