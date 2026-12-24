import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { genaiStatsMock } from '../../mocks'
import TotalsStrip from './totals-strip.vue'

const { total } = genaiStatsMock
const render = (patch: object = {}) =>
  mount(TotalsStrip, { props: { total: { ...total, ...patch } } })

describe('TotalsStrip', () => {
  it('sums the chats and says what is not in the sums', () => {
    const text = render().text()
    expect(text).toContain('Failed 4, 20%')
    expect(text).toContain(`, ${total.unpriced_calls} calls without price`)
    expect(text).toContain(`${total.untokened_calls} not reported`)
  })

  it('no priced call: the cost is unknown, not $0', () => {
    const text = render({ cost_usd: null, unpriced_calls: 20 }).text()
    expect(text).toContain('—')
    expect(text).not.toContain('$')
  })

  it('no call reports tokens: the sum is unknown, not 0', () => {
    const text = render({ calls: 2, untokened_calls: 2, input_tokens: 0, output_tokens: 0 }).text()
    expect(text).toContain('Tokens in / out —, 2 not reported')
  })

  it('one call without price is singular; none: nothing is added', () => {
    expect(render({ unpriced_calls: 1 }).text()).toContain(', 1 call without price')
    expect(render({ unpriced_calls: 0 }).text()).not.toContain('without price')
  })

  it('counts the chats next to their calls', () => {
    const text = render({ chats: 7, calls: 1246 }).text()
    expect(text).toContain('Chats 7')
    expect(text).toContain('Calls 1,246')
  })
})
