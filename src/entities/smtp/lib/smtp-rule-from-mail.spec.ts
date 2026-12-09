import { describe, expect, it } from 'vitest'
import type { LocationQuery } from 'vue-router'
import { validateRule } from './smtp-rule'
import { mailRuleLink, mailRuleSeed, ruleFromMail, seedFromQuery } from './smtp-rule-from-mail'

const payload = {
  subject: 'Order ORD-1 has shipped',
  from: [{ name: 'Shop', email: 'orders@shop.example.com' }],
  to: [{ email: 'kim@full.example.com' }, { email: 'b@x' }]
}

describe('rule from a mail', () => {
  it('the link carries the mail to the Rules tab and back', () => {
    const link = mailRuleLink(mailRuleSeed('uuid-1', payload, 'shop'))
    expect(link.path).toBe('/smtp/rules')
    expect(link.query).toEqual({
      from_mail: 'uuid-1',
      subject: 'Order ORD-1 has shipped',
      from: 'orders@shop.example.com',
      to: 'kim@full.example.com',
      project: 'shop'
    })
    expect(seedFromQuery(link.query as LocationQuery)).toEqual(mailRuleSeed('uuid-1', payload, 'shop'))
  })

  it('no mail in the address: no seed', () => {
    expect(seedFromQuery({})).toBeNull()
  })

  it('a refused recipient is picked over the first one', () => {
    const seed = mailRuleSeed('u', { ...payload, rejected_recipients: [{ email: 'b@x', stage: 'rcpt', action: 'reply', rule_id: 'r', rule_name: '' }] })
    expect(seed.to).toBe('b@x')
  })

  it('prefills sender and recipient at RCPT TO, a valid rule', () => {
    const input = ruleFromMail(mailRuleSeed('u', payload, 'shop'))
    expect(input).toMatchObject({
      project: 'shop',
      name: 'orders-to-kim',
      stage: 'rcpt',
      conditions: [
        { field: 'from', op: 'equals', value: 'orders@shop.example.com' },
        { field: 'to', op: 'equals', value: 'kim@full.example.com' }
      ]
    })
    expect(validateRule(input)).toEqual({})
  })
})
