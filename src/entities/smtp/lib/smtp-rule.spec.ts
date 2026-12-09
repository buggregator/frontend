import { describe, expect, it } from 'vitest'
import type { SmtpRuleInput } from '../types'
import {
  cleanRule,
  clientSees,
  conditionsSummary,
  conditionText,
  emptyRule,
  fieldStageError,
  neededStage,
  RULE_TEMPLATES,
  validateRule
} from './smtp-rule'

const rule = (over: Partial<SmtpRuleInput> = {}): SmtpRuleInput => ({ ...emptyRule(), ...over })

describe('SMTP rule: what each stage knows', () => {
  it('a subject or header is known only at DATA', () => {
    expect(fieldStageError('subject', 'rcpt')).toMatch(/only at DATA/)
    expect(fieldStageError('header', 'mail')).toMatch(/only at DATA/)
    expect(fieldStageError('subject', 'data')).toBe('')
  })

  it('the sender from MAIL FROM on, the recipient from RCPT TO on', () => {
    expect(fieldStageError('from', 'auth')).not.toBe('')
    expect(fieldStageError('from', 'mail')).toBe('')
    expect(fieldStageError('to', 'mail')).not.toBe('')
    expect(fieldStageError('to', 'rcpt')).toBe('')
  })

  it('the stage every condition fits is the latest one they need', () => {
    expect(neededStage([])).toBe('auth')
    expect(neededStage([{ field: 'from', op: 'equals', value: 'a' }])).toBe('mail')
    expect(
      neededStage([
        { field: 'to', op: 'equals', value: 'a' },
        { field: 'subject', op: 'contains', value: 'Invoice' }
      ])
    ).toBe('data')
  })
})

describe('validateRule', () => {
  it('a subject condition at RCPT is an error on that condition', () => {
    const errors = validateRule(rule({ stage: 'rcpt', conditions: [{ field: 'subject', op: 'contains', value: 'x' }] }))
    expect(errors['conditions.0']).toMatch(/Subject is known only at DATA/)
  })

  it('a reply needs a 4xx or 5xx code', () => {
    expect(validateRule(rule({ reply: { code: 250, enhanced: '', message: '' } }))['reply.code']).toBeTruthy()
    expect(validateRule(rule({ reply: { code: 550, enhanced: '', message: 'x' } }))['reply.code']).toBeUndefined()
  })

  it('the enhanced code starts with the code’s first digit', () => {
    expect(validateRule(rule({ reply: { code: 452, enhanced: '5.2.2', message: '' } }))['reply.enhanced']).toBeTruthy()
    expect(validateRule(rule({ reply: { code: 452, enhanced: '4.2.2', message: '' } }))['reply.enhanced']).toBeUndefined()
  })

  it('a drop needs no code; an accept needs a delay', () => {
    expect(validateRule(rule({ action: 'disconnect', reply: { code: 0, enhanced: '', message: '' } }))).toEqual({})
    expect(validateRule(rule({ action: 'accept', delay_ms: 0 })).delay_ms).toMatch(/set a delay/)
  })

  it('delay up to 60 s and chance 1..100', () => {
    expect(validateRule(rule({ delay_ms: 60001 })).delay_ms).toBeTruthy()
    expect(validateRule(rule({ probability: 0 })).probability).toBeTruthy()
    expect(validateRule(rule({ probability: 30, delay_ms: 2000 }))).toEqual({})
  })

  it('the reply text limit is 512 UTF-8 bytes, as the server counts', () => {
    expect(validateRule(rule({ reply: { code: 550, enhanced: '', message: 'a'.repeat(512) } }))['reply.message']).toBeUndefined()
    expect(validateRule(rule({ reply: { code: 550, enhanced: '', message: 'ü'.repeat(257) } }))['reply.message']).toMatch(/512 bytes/)
  })

  it('a condition needs a value unless it checks presence', () => {
    expect(validateRule(rule({ conditions: [{ field: 'to', op: 'equals', value: ' ' }] }))['conditions.0']).toBeTruthy()
    expect(validateRule(rule({ conditions: [{ field: 'to', op: 'exists' }] }))).toEqual({})
  })

  it('the ready templates are valid rules', () => {
    for (const t of RULE_TEMPLATES) expect(validateRule(t.input())).toEqual({})
  })
})

describe('texts', () => {
  it('a condition in one line', () => {
    expect(conditionText({ field: 'to', op: 'equals', value: '*@full.example.com' })).toBe('to *@full.example.com')
    expect(conditionText({ field: 'subject', op: 'contains', value: 'Invoice' })).toBe('subject ~ Invoice')
    expect(conditionText({ field: 'header', name: 'X-Tag', op: 'exists' })).toBe('header X-Tag exists')
  })

  it('the list shows the first condition and how many more', () => {
    expect(conditionsSummary([])).toBe('any mail')
    expect(
      conditionsSummary([
        { field: 'to', op: 'equals', value: 'a@b' },
        { field: 'from', op: 'equals', value: 'c@d' }
      ])
    ).toBe('to a@b +1')
  })

  it('what the client will see', () => {
    expect(clientSees(rule({ stage: 'rcpt', reply: { code: 452, enhanced: '4.2.2', message: 'Mailbox full' }, delay_ms: 2000 }))).toBe(
      '452 4.2.2 Mailbox full after 2 s'
    )
    expect(clientSees(rule({ action: 'disconnect' }))).toBe('connection closed, no reply')
  })
})

describe('cleanRule', () => {
  it('trims, drops values of presence checks and names of non-header fields, empties a drop’s reply', () => {
    const out = cleanRule(
      rule({
        name: ' x ',
        action: 'disconnect',
        conditions: [
          { field: 'to', name: 'leftover', op: 'equals', value: ' a@b ' },
          { field: 'header', name: ' X-Tag ', op: 'exists', value: 'leftover' }
        ]
      })
    )
    expect(out.name).toBe('x')
    expect(out.reply).toEqual({ code: 0, enhanced: '', message: '' })
    expect(out.conditions).toEqual([
      { field: 'to', op: 'equals', value: 'a@b' },
      { field: 'header', name: 'X-Tag', op: 'exists' }
    ])
  })
})
