import type { SmtpStage } from '../types'

// Apart from smtp-rule.ts: a card of the feed names the stage, so this is in the
// first load, and the rules are not.
export type SmtpStageInfo = {
  id: SmtpStage
  // the SMTP command the client sends
  label: string
  // what the server knows at this step
  knows: string
  // one line under the strip for the picked step
  hint: string
}

// In session order (CONNECT/EHLO come before AUTH and cannot be answered).
export const SMTP_STAGES: SmtpStageInfo[] = [
  {
    id: 'auth',
    label: 'AUTH',
    knows: 'Login only',
    hint: 'At AUTH the server knows only the login (the project). No sender, no recipients yet.'
  },
  {
    id: 'mail',
    label: 'MAIL FROM',
    knows: 'The sender',
    hint: 'At MAIL FROM the server knows the sender. Recipients, subject and headers come later.'
  },
  {
    id: 'rcpt',
    label: 'RCPT TO',
    knows: 'Sender and one receiver',
    hint:
      'At RCPT TO the server knows only the envelope. Subject and headers come later, at DATA. ' +
      'Checked per recipient: other recipients of the same mail still get 250.'
  },
  {
    id: 'data',
    label: 'DATA',
    knows: 'The whole mail',
    hint: 'At DATA the server has the whole mail. A reply here comes after the client sent the body.'
  }
]


export const stageInfo = (stage: SmtpStage): SmtpStageInfo =>
  SMTP_STAGES.find((s) => s.id === stage) ?? SMTP_STAGES[3]

export const STAGE_SHORT: Record<SmtpStage, string> = {
  auth: 'AUTH',
  mail: 'MAIL',
  rcpt: 'RCPT',
  data: 'DATA'
}
