import { describe, expect, it } from 'vitest'
import type { SMTP, SmtpRejection } from '../types'
import { answerTalk, answerText, answerTitle } from './mail-answer'
import { smtpRejectInfo } from './smtp-reject'

const rule = { rule_id: 'r', rule_name: 'full' }
const reply = (stage: SmtpRejection['stage']): SmtpRejection => ({ stage, action: 'reply', code: 452, enhanced: '4.2.2', message: 'Mailbox full', ...rule })
const words = (payload: Partial<SMTP>) => {
  const info = smtpRejectInfo(payload as SMTP)!
  return `${answerTitle(info)} ${answerText(info)}`
}

describe('what a rule did to a mail', () => {
  it('an attempt: the code, the step, and that no mail came', () => {
    expect(words({ rejected: reply('rcpt'), attempt: true })).toBe(
      'Refused: 452, at RCPT TO. Your app got this error. The mail itself never came, so there is no subject and no text.'
    )
  })

  it('a refusal after the body says the mail came', () => {
    expect(words({ rejected: reply('data') })).toContain('The mail came in full')
  })

  it('refused for some: how many, and the others got it', () => {
    const rejected_recipients = [{ ...reply('rcpt'), email: 'bob@x.test' }]
    expect(words({ to: [{ email: 'anna@x.test' }], rejected_recipients })).toBe(
      'Refused for 1 of the recipients, at RCPT TO. The server took the mail for the others.'
    )
  })

  it('a dropped connection has no code', () => {
    expect(words({ rejected: { stage: 'data', action: 'disconnect', ...rule } })).toBe(
      'The connection was closed at DATA. Your app got no reply.'
    )
  })

  it('the talk ends with the reply to the refused address', () => {
    const rejected_recipients = [{ ...reply('rcpt'), email: 'bob@x.test' }]
    const talk = answerTalk({ to: [{ email: 'anna@x.test' }], rejected_recipients } as SMTP)
    expect(talk.slice(-2).map((l) => l.text)).toEqual(['RCPT TO:<bob@x.test>', '452 4.2.2 Mailbox full'])
    expect(answerTalk({} as SMTP)).toEqual([])
  })
})
