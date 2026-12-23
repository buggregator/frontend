import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { genaiCallMock } from '../../mocks'
import TokenBreakdown from './token-breakdown.vue'

const render = (patch: object = {}) => mount(TokenBreakdown, { props: { call: { ...genaiCallMock, ...patch } } })

describe('TokenBreakdown', () => {
  it('names every part with its number and the cost', () => {
    const text = render().text().replace(/\s+/g, ' ')
    for (const part of ['Input', '3,810', 'new 520', 'cache read 3,290', 'Output', '412', 'reasoning —', '≈$0.0087']) {
      expect(text).toContain(part)
    }
  })

  it('a failed call: not reported, and no cost to estimate', () => {
    const text = render({ input_tokens: null, output_tokens: null, cost_usd: null, error: 'x' }).text()
    expect(text).toContain('Not reported by the provider: the call failed before an answer.')
    expect(text).toContain('price unknown')
  })

  it('a span without counts blames the SDK, not the provider', () => {
    const text = render({ input_tokens: null, output_tokens: null, cost_usd: null, source: 'span', error: '' }).text()
    expect(text).toContain('Not reported by the SDK in this span.')
  })
})
