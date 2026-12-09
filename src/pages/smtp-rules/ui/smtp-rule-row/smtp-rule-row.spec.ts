import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { emptyRule, type SmtpRule } from '@/entities/smtp'
import SmtpRuleRow from './smtp-rule-row.vue'

const rule = (over: Partial<SmtpRule> = {}): SmtpRule => ({
  ...emptyRule(),
  id: 'r1',
  name: 'mailbox-full',
  conditions: [{ field: 'to', op: 'equals', value: '*@full.example.com' }],
  reply: { code: 452, enhanced: '4.2.2', message: 'Mailbox full' },
  delay_ms: 2000,
  position: 0,
  source: 'api',
  read_only: false,
  ...over
})

describe('SmtpRuleRow', () => {
  it('stage, condition in mono, name, source, delay, code and hits', () => {
    const row = mount(SmtpRuleRow, { props: { rule: rule(), order: 2, hits: 3 } })
    expect(row.get('.smtp-rule-row__stage').text()).toBe('RCPT')
    expect(row.get('.smtp-rule-row__cond').text()).toBe('to *@full.example.com')
    expect(row.text()).toContain('mailbox-full')
    expect(row.text()).toContain('api')
    expect(row.text()).toContain('2 s')
    expect(row.text()).toContain('3 hits')
    expect(row.get('[data-test="smtp-rule-code"]').classes()).toContain('smtp-rule-row__code--temp')
  })

  it('5xx is rose, a drop violet', () => {
    expect(mount(SmtpRuleRow, { props: { rule: rule({ reply: { code: 550, enhanced: '', message: '' } }), order: 1 } })
      .get('[data-test="smtp-rule-code"]').classes()).toContain('smtp-rule-row__code--perm')
    const drop = mount(SmtpRuleRow, { props: { rule: rule({ action: 'disconnect' }), order: 1 } }).get('[data-test="smtp-rule-code"]')
    expect(drop.classes()).toContain('smtp-rule-row__code--drop')
    expect(drop.text()).toContain('drop')
  })

  it('a yaml rule: switch off limits, no move buttons, «yaml» tag', () => {
    const row = mount(SmtpRuleRow, { props: { rule: rule({ read_only: true, source: 'config' }), order: 1 } })
    expect(row.get('[role="switch"]').attributes('disabled')).toBeDefined()
    expect(row.find('.smtp-rule-row__actions').exists()).toBe(false)
    expect(row.text()).toContain('yaml')
  })

  it('Alt+↑/↓ moves the rule, plain arrows do not', async () => {
    const row = mount(SmtpRuleRow, { props: { rule: rule(), order: 2, canMoveUp: true, canMoveDown: false } })
    const main = row.get('.smtp-rule-row__main')
    await main.trigger('keydown', { key: 'ArrowUp', altKey: true })
    await main.trigger('keydown', { key: 'ArrowDown', altKey: true })
    await main.trigger('keydown', { key: 'ArrowUp' })
    expect(row.emitted('move')).toEqual([[row.props('rule'), -1]])
  })

  it('click edits, the switch toggles', async () => {
    const row = mount(SmtpRuleRow, { props: { rule: rule(), order: 1 } })
    await row.get('.smtp-rule-row__main').trigger('click')
    await row.get('[role="switch"]').trigger('click')
    expect(row.emitted('edit')).toHaveLength(1)
    expect(row.emitted('toggle')).toHaveLength(1)
  })
})
