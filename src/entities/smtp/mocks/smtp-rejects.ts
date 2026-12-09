import type { ServerEvent } from '@/shared/types'
import type { SMTP, SmtpRejection } from '../types'
import smtpWelcomeMock from './smtp-welcome.json'

// Mails an SMTP mock rule answered (#531), shaped as the server stores them
// (modules/smtp/handler.go: rejected, attempt, rejected_recipients).
const base = smtpWelcomeMock as unknown as ServerEvent<SMTP>

const reply = (over: Partial<SmtpRejection>): SmtpRejection => ({
  stage: 'data',
  action: 'reply',
  code: 451,
  enhanced: '4.3.0',
  message: 'Try again later',
  rule_id: 'rule-flaky',
  rule_name: 'flaky-relay',
  ...over
})

const mailbox = reply({ stage: 'rcpt', code: 452, enhanced: '4.2.2', message: 'Mailbox full', rule_id: 'rule-full', rule_name: 'mailbox-full' })

export const smtpRejectedDataMock: ServerEvent<SMTP> = {
  ...base,
  uuid: 'rej-data-0001',
  payload: { ...base.payload, rejected: reply({}) }
}

export const smtpAttemptMock: ServerEvent<SMTP> = {
  ...base,
  uuid: 'rej-rcpt-0001',
  payload: {
    id: null,
    subject: '',
    from: [{ email: 'orders@example.com' }],
    to: [{ email: 'sam@full.example.com' }],
    cc: [],
    bcc: [],
    reply_to: [],
    text: '',
    html: '',
    raw: '',
    attempt: true,
    rejected: mailbox,
    rejected_recipients: [{ ...mailbox, email: 'sam@full.example.com' }]
  }
}

export const smtpPartialMock: ServerEvent<SMTP> = {
  ...base,
  uuid: 'rej-part-0001',
  payload: {
    ...base.payload,
    to: [{ email: 'dana.lee@example.com' }, { email: 'warehouse@example.com' }, { email: 'kim@full.example.com' }],
    rejected_recipients: [{ ...mailbox, email: 'kim@full.example.com' }]
  }
}

export const smtpDroppedMock: ServerEvent<SMTP> = {
  ...base,
  uuid: 'rej-drop-0001',
  payload: {
    ...base.payload,
    rejected: reply({ action: 'disconnect', code: undefined, enhanced: undefined, message: undefined, rule_id: 'rule-drop', rule_name: 'drop-on-invoices' })
  }
}
