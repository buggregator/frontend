import { describe, expect, it } from 'vitest'
import type { SmtpRejection } from '../types'
import { smtpRejectInfo, smtpTalk } from './smtp-reject'

const rej = (over: Partial<SmtpRejection> = {}): SmtpRejection => ({
  stage: 'data',
  action: 'reply',
  code: 451,
  enhanced: '4.3.0',
  message: 'Try again later',
  rule_id: 'r1',
  rule_name: 'flaky-relay',
  ...over
})

describe('smtpRejectInfo', () => {
  it('a mail no rule touched has no mark', () => {
    expect(smtpRejectInfo({ to: [{ email: 'a@b' }] })).toBeNull()
  })

  it('refused after DATA: the whole mail is kept', () => {
    const info = smtpRejectInfo({ rejected: rej(), to: [{ email: 'a@b' }] })
    expect(info).toMatchObject({ kind: 'rejected', label: 'rejected 451 · DATA', mark: { word: 'rejected', step: '451 · DATA' }, reply: '451 4.3.0 Try again later', attempt: false, ruleName: 'flaky-relay' })
  })

  it('refused at RCPT for every recipient: an attempt', () => {
    const r = rej({ stage: 'rcpt', code: 452, enhanced: '4.2.2', message: 'Mailbox full' })
    const info = smtpRejectInfo({ rejected: r, attempt: true, rejected_recipients: [{ ...r, email: 'sam@full.example.com' }], to: [{ email: 'sam@full.example.com' }] })
    expect(info).toMatchObject({ kind: 'rejected', label: 'rejected 452 · RCPT', attempt: true })
  })

  it('one of three recipients refused: partly rejected', () => {
    const r = rej({ stage: 'rcpt', code: 452 })
    const info = smtpRejectInfo({
      rejected_recipients: [{ ...r, email: 'Kim@full.example.com' }],
      to: [{ email: 'a@x' }, { email: 'b@x' }, { email: 'kim@full.example.com' }]
    })
    expect(info?.kind).toBe('partial')
    expect(info?.label).toBe('1 of 3 rejected · 452 RCPT')
    expect(info?.refused.has('kim@full.example.com')).toBe(true)
  })

  it('a mail delivered to a@x, with b@y (Bcc) refused at RCPT, is partial', () => {
    const info = smtpRejectInfo({
      to: [{ email: 'a@x.test' }],
      rejected_recipients: [{ email: 'b@y.test', stage: 'rcpt', action: 'reply', code: 550, enhanced: '5.1.1', message: 'User unknown', rule_id: 'r1', rule_name: 'unknown' }],
    } as never)
    expect(info?.kind).toBe('partial')
  })

  it('the count is the envelope: To, Cc, Bcc strings and the refused, unique', () => {
    const r = rej({ stage: 'rcpt', code: 452 })
    const info = smtpRejectInfo({
      to: [{ email: 'A@x' }],
      cc: [{ email: 'c@x' }],
      bcc: ['d@x', 'a@x'],
      rejected_recipients: [{ ...r, email: 'e@x' }]
    } as never)
    expect(info?.label).toBe('1 of 4 rejected · 452 RCPT')
  })

  it('a dropped connection has no reply', () => {
    const info = smtpRejectInfo({ rejected: rej({ action: 'disconnect', code: undefined, enhanced: undefined, message: undefined }), attempt: true })
    expect(info).toMatchObject({ kind: 'dropped', label: 'dropped · DATA', reply: '' })
  })
})

describe('smtpTalk', () => {
  it('goes up to the answered step and marks the reply', () => {
    const lines = smtpTalk({ stage: 'rcpt', action: 'reply', reply: '452 4.2.2 Mailbox full', from: 'o@shop', to: 'sam@full', delayMs: 2000 })
    expect(lines.map((l) => `${l.who}: ${l.text}`)).toContain('C: RCPT TO:<sam@full>')
    const last = lines[lines.length - 1]
    expect(last).toEqual({ who: 'S', text: '(waits 2 s) 452 4.2.2 Mailbox full', hit: true })
    expect(lines.some((l) => l.text.startsWith('DATA'))).toBe(false)
  })

  it('AUTH shows only when a rule answers it; short leaves out the greeting', () => {
    expect(smtpTalk({ stage: 'data', action: 'reply', reply: 'x' }).some((l) => l.text.startsWith('AUTH'))).toBe(false)
    expect(smtpTalk({ stage: 'auth', action: 'reply', reply: '535' }).map((l) => l.text)).toContain('AUTH PLAIN …')
    expect(smtpTalk({ stage: 'mail', action: 'reply', reply: '550', short: true })[0]).toEqual({ who: 'C', text: 'MAIL FROM:<sender@example.com>' })
  })

  it('a drop closes the connection', () => {
    const lines = smtpTalk({ stage: 'data', action: 'disconnect', reply: '' })
    expect(lines[lines.length - 1]).toMatchObject({ text: 'connection closed', hit: true })
  })
})
