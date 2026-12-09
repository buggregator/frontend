import { describe, expect, it } from 'vitest'
import type { ServerEvent } from '@/shared/types'
import type { SMTP, SmtpRuleInput } from '../types'
import { emptyRule } from './smtp-rule'
import { checkRuleAgainstMails, globMatch, ruleMatchesMail } from './smtp-rule-match'

const mail = (uuid: string, from: string, to: string[], subject = '', project: string | null = null): ServerEvent<Partial<SMTP>> => ({
  uuid,
  type: 'smtp',
  project,
  timestamp: 0,
  payload: { subject, from: [{ email: from }], to: to.map((email) => ({ email })) }
})

const rule = (over: Partial<SmtpRuleInput>): SmtpRuleInput => ({ ...emptyRule(), ...over })

describe('globMatch (as rules.go)', () => {
  it('* is any text, case does not matter', () => {
    expect(globMatch('*@full.example.com', 'Sam@FULL.example.com')).toBe(true)
    expect(globMatch('*@full.example.com', 'sam@example.com')).toBe(false)
    expect(globMatch('a*b*c', 'axxbyyc')).toBe(true)
    expect(globMatch('exact@x', 'exact@x')).toBe(true)
  })
})

describe('ruleMatchesMail', () => {
  it('at RCPT one recipient matching is enough', () => {
    const r = rule({ stage: 'rcpt', conditions: [{ field: 'to', op: 'equals', value: '*@full.example.com' }] })
    expect(ruleMatchesMail(r, mail('1', 'o@shop', ['a@x', 'kim@full.example.com']))).toBe(true)
    expect(ruleMatchesMail(r, mail('2', 'o@shop', ['a@x']))).toBe(false)
  })

  it('sender, subject, not_equals and presence', () => {
    expect(ruleMatchesMail(rule({ stage: 'data', conditions: [{ field: 'subject', op: 'contains', value: 'invoice' }] }), mail('1', 'a@b', [], 'Invoice INV-1'))).toBe(true)
    expect(ruleMatchesMail(rule({ conditions: [{ field: 'from', op: 'not_equals', value: '*@shop' }] }), mail('1', 'o@shop', []))).toBe(false)
    expect(ruleMatchesMail(rule({ stage: 'data', conditions: [{ field: 'subject', op: 'not_exists' }] }), mail('1', 'a@b', []))).toBe(true)
  })

  it('Bcc recipients (plain strings) are recipients too', () => {
    const r = rule({ stage: 'rcpt', conditions: [{ field: 'to', op: 'equals', value: 'hidden@x' }] })
    const e = mail('1', 'o@shop', ['a@x'])
    e.payload.bcc = ['hidden@x'] as never
    expect(ruleMatchesMail(r, e)).toBe(true)
  })

  it('a project rule matches only its project', () => {
    expect(ruleMatchesMail(rule({ project: 'shop' }), mail('1', 'a@b', [], '', 'blog'))).toBe(false)
    expect(ruleMatchesMail(rule({ project: 'shop' }), mail('1', 'a@b', [], '', 'shop'))).toBe(true)
  })
})

describe('checkRuleAgainstMails', () => {
  const events = [
    mail('1', 'o@shop', ['sam@full.example.com']),
    { uuid: 'x', type: 'monolog', project: null, timestamp: 0, payload: {} },
    mail('2', 'o@shop', ['a@x']),
    mail('3', 'o@shop', ['kim@full.example.com'])
  ] as ServerEvent<unknown>[]

  it('counts the matching mails among the last ones', () => {
    const r = rule({ conditions: [{ field: 'to', op: 'equals', value: '*@full.example.com' }] })
    const check = checkRuleAgainstMails(r, events)
    expect(check.checked).toBe(3)
    expect(check.matched.map((e) => e.uuid)).toEqual(['1', '3'])
    expect(checkRuleAgainstMails(r, events, 2).checked).toBe(2)
  })

  it('a condition still without a value does not narrow the check', () => {
    const check = checkRuleAgainstMails(rule({ conditions: [{ field: 'to', op: 'equals', value: '' }] }), events)
    expect(check.matched).toHaveLength(3)
  })

  it('header conditions cannot be checked in the browser', () => {
    const check = checkRuleAgainstMails(rule({ stage: 'data', conditions: [{ field: 'header', name: 'X-Tag', op: 'exists' }] }), events)
    expect(check).toMatchObject({ unsupported: true, matched: [] })
  })
})
