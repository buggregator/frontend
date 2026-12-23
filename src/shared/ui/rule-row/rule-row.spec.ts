import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { RuleRow } from '.'

const props = {
  order: 1, label: 'rule 1', enabled: true, lead: 'GET', condition: '/a', source: 'api', answer: '429', tone: 'temp' as const
}

describe('RuleRow icons', () => {
  it('a delay is a tag with a clock, named for screen readers', () => {
    const row = mount(RuleRow, { props: { ...props, delay: '2 s' } })
    expect(row.find('[data-icon="clock"]').exists()).toBe(true)
    expect(row.text()).toMatch(/delay\s+2 s/)
    expect(mount(RuleRow, { props }).find('[data-icon="clock"]').exists()).toBe(false)
  })

  it('a dropped connection has the unplugged icon, another answer none', () => {
    const drop = mount(RuleRow, { props: { ...props, answer: 'drop', tone: 'drop' } })
    expect(drop.get('[data-test="rule-answer"]').find('[data-icon="plug-off"]').exists()).toBe(true)
    expect(mount(RuleRow, { props }).get('[data-test="rule-answer"]').find('.icon-svg').exists()).toBe(false)
  })

  it('the move buttons keep their names', () => {
    const row = mount(RuleRow, { props: { ...props, canMoveUp: true, canMoveDown: true } })
    expect(row.findAll('.rule-row__actions button').map((b) => b.attributes('aria-label'))).toEqual([
      'Move rule 1 up', 'Move rule 1 down'
    ])
  })
})
