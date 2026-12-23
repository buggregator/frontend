import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { genaiStatsMock } from '../../mocks'
import TotalsStrip from './totals-strip.vue'

const { total } = genaiStatsMock
const render = (patch: object = {}, compact = false) =>
  mount(TotalsStrip, { props: { total: { ...total, ...patch }, compact } })

describe('TotalsStrip', () => {
  it('sums the calls and says what is not in the sums', () => {
    const text = render().text()
    expect(text).toContain('420%')
    expect(text).toContain(`+ ${total.unpriced_calls} calls without price`)
    expect(text).toContain(`${total.untokened_calls} not reported`)
  })

  it('no priced call: the cost is unknown, not $0', () => {
    const text = render({ cost_usd: null, unpriced_calls: 20 }).text()
    expect(text).toContain('—')
    expect(text).not.toContain('$')
  })

  it('one call without price is singular; none: nothing is added', () => {
    expect(render({ unpriced_calls: 1 }).text()).toContain('+ 1 call without price')
    expect(render({ unpriced_calls: 0 }).text()).not.toContain('without price')
  })

  it('beside the panel: calls, cost and duration', () => {
    expect(render({}, true).findAll('dt').map((d) => d.text())).toEqual(['Calls', 'Cost (estimate)', 'Duration p50 / p95'])
  })
})
