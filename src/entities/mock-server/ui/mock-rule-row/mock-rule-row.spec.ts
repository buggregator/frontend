import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { MockRule } from '../../types'
import MockRuleRow from './mock-rule-row.vue'

const rule = (over: Partial<MockRule> = {}): MockRule => ({
  id: 'a', project: '', name: 'Pay', method: 'POST', path: '/payments', status: 200, headers: {}, body: '',
  delay_ms: 0, enabled: true, position: 0, source: 'api', read_only: false, ...over,
})

describe('MockRuleRow', () => {
  it('tags a rule with conditions and lists them on hover', () => {
    const w = mount(MockRuleRow, {
      props: {
        order: 1,
        rule: rule({
          conditions: [
            { in: 'body', name: 'card.token', op: 'equals', value: 'tok_ok' },
            { in: 'header', name: 'X-Key', op: 'exists' },
          ],
        }),
      },
    })
    const tag = w.find('.mock-rule-row__tag--conditions')
    expect(tag.text()).toBe('+2 conditions')
    expect(tag.attributes('title')).toBe('body card.token = tok_ok\nheader X-Key is present')
  })

  it('has no tag without conditions', () => {
    expect(mount(MockRuleRow, { props: { order: 1, rule: rule() } }).find('.mock-rule-row__tag--conditions').exists()).toBe(false)
  })

  it('the switch asks to toggle and waits for the page; it does not open the rule', async () => {
    const w = mount(MockRuleRow, { props: { order: 1, rule: rule() } })
    const box = w.get<HTMLInputElement>('[role="switch"]')
    expect(w.get('.mock-rule-row__switch').text()).toBe('Enabled: Pay')
    expect(w.get('.mock-rule-row__switch').attributes('title')).toBe('Turn off')

    await box.setValue(false)
    expect(w.emitted('toggle')).toEqual([[rule()]])
    expect(w.emitted('select')).toBeUndefined()
    await w.vm.$nextTick()
    expect(box.element.checked).toBe(true)

    await w.setProps({ rule: rule({ enabled: false }) })
    expect(box.element.checked).toBe(false)
  })

  it('a yaml rule has its switch disabled', () => {
    const w = mount(MockRuleRow, { props: { order: 1, rule: rule({ read_only: true }) } })
    expect(w.get('[role="switch"]').attributes('disabled')).toBeDefined()
    expect(w.get('.mock-rule-row__switch').attributes('title')).toBe('Defined in buggregator.yaml')
  })
})
